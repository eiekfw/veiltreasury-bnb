import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";

describe("ConfidentialDarkPool (Zama FHEVM Sealed-Bid OTC)", function () {
  const PAIR_BNB_CUSDC = ethers.keccak256(ethers.toUtf8Bytes("BNB/cUSDC"));

  async function deployFixture() {
    const [operator, buyer, seller, observer] = await ethers.getSigners();

    const CUsdc = await ethers.getContractFactory("ConfidentialUSDC");
    const cUsdc = await CUsdc.deploy();
    await cUsdc.waitForDeployment();
    const cUsdcAddr = await cUsdc.getAddress();

    const DarkPool = await ethers.getContractFactory("ConfidentialDarkPool");
    const darkPool = await DarkPool.deploy(cUsdcAddr);
    await darkPool.waitForDeployment();
    const darkPoolAddr = await darkPool.getAddress();

    // Fund buyer with 50,000 cUSDC (micro units) and authorize DarkPool as operator
    await cUsdc.mint(buyer.address, 50_000_000_000n);
    const until = Math.floor(Date.now() / 1000) + 86400 * 30;
    await cUsdc.connect(buyer).setOperator(darkPoolAddr, until);

    return { cUsdc, cUsdcAddr, darkPool, darkPoolAddr, operator, buyer, seller, observer };
  }

  it("matches crossing sealed-bid orders at midpoint and settles confidentially in ERC-7984", async function () {
    const { cUsdc, cUsdcAddr, darkPool, darkPoolAddr, buyer, seller, observer } = await deployFixture();

    // Buyer submits sealed BUY: limit $620 (620_000_000 micro-cUSDC), qty 10 BNB
    const buyPrice = 620_000_000n;
    const buyQty = 10n;
    const encBuy = await fhevm
      .createEncryptedInput(darkPoolAddr, buyer.address)
      .add64(buyPrice)
      .add64(buyQty)
      .encrypt();

    await darkPool
      .connect(buyer)
      .submitOrder(PAIR_BNB_CUSDC, true, encBuy.handles[0], encBuy.handles[1], encBuy.inputProof);

    // Seller submits sealed SELL: limit $600 (600_000_000 micro-cUSDC), qty 6 BNB
    const sellPrice = 600_000_000n;
    const sellQty = 6n;
    const encSell = await fhevm
      .createEncryptedInput(darkPoolAddr, seller.address)
      .add64(sellPrice)
      .add64(sellQty)
      .encrypt();

    await darkPool
      .connect(seller)
      .submitOrder(PAIR_BNB_CUSDC, false, encSell.handles[0], encSell.handles[1], encSell.inputProof);

    // Homomorphic match + atomic cUSDC settlement
    await darkPool.matchOrders(0, 1, true);

    const receipt = await darkPool.getMatchReceipt(0);
    const matched = await fhevm.userDecryptEbool(receipt.encryptedMatched, darkPoolAddr, buyer);
    const fillSize = await fhevm.userDecryptEuint(FhevmType.euint64, receipt.encryptedFillSize, darkPoolAddr, buyer);
    const clearingPrice = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      receipt.encryptedClearingPrice,
      darkPoolAddr,
      seller
    );
    const notional = await fhevm.userDecryptEuint(FhevmType.euint64, receipt.encryptedNotional, darkPoolAddr, seller);

    // Expected: matched=true, fill=6, midpoint=(620+600)/2=610, notional=3660 cUSDC
    expect(matched).to.equal(true);
    expect(fillSize).to.equal(6n);
    expect(clearingPrice).to.equal(610_000_000n);
    expect(notional).to.equal(3_660_000_000n);

    // Verify residual depth updated homomorphically: buyer 10 - 6 = 4, seller 6 - 6 = 0
    const buyOrder = await darkPool.getOrder(0);
    const sellOrder = await darkPool.getOrder(1);
    const buyRem = await fhevm.userDecryptEuint(FhevmType.euint64, buyOrder.encRemaining, darkPoolAddr, buyer);
    const sellRem = await fhevm.userDecryptEuint(FhevmType.euint64, sellOrder.encRemaining, darkPoolAddr, seller);
    expect(buyRem).to.equal(4n);
    expect(sellRem).to.equal(0n);

    // Verify seller received 3,660 cUSDC confidentially
    const sellerTokenBal = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      await cUsdc.confidentialBalanceOf(seller.address),
      cUsdcAddr,
      seller
    );
    expect(sellerTokenBal).to.equal(3_660_000_000n);

    // Unrelated observer cannot decrypt fill size
    let observerBlocked = false;
    try {
      await fhevm.userDecryptEuint(FhevmType.euint64, receipt.encryptedFillSize, darkPoolAddr, observer);
    } catch {
      observerBlocked = true;
    }
    expect(observerBlocked).to.equal(true);
  });

  it("handles non-crossing orders branchlessly with zero fill and unchanged depth", async function () {
    const { darkPool, darkPoolAddr, buyer, seller } = await deployFixture();

    // Buyer bids $580, Seller asks $615 -> no cross
    const encBuy = await fhevm
      .createEncryptedInput(darkPoolAddr, buyer.address)
      .add64(580_000_000n)
      .add64(8n)
      .encrypt();
    await darkPool
      .connect(buyer)
      .submitOrder(PAIR_BNB_CUSDC, true, encBuy.handles[0], encBuy.handles[1], encBuy.inputProof);

    const encSell = await fhevm
      .createEncryptedInput(darkPoolAddr, seller.address)
      .add64(615_000_000n)
      .add64(5n)
      .encrypt();
    await darkPool
      .connect(seller)
      .submitOrder(PAIR_BNB_CUSDC, false, encSell.handles[0], encSell.handles[1], encSell.inputProof);

    await darkPool.matchOrders(0, 1, false);

    const receipt = await darkPool.getMatchReceipt(0);
    const matched = await fhevm.userDecryptEbool(receipt.encryptedMatched, darkPoolAddr, buyer);
    const fillSize = await fhevm.userDecryptEuint(FhevmType.euint64, receipt.encryptedFillSize, darkPoolAddr, buyer);
    expect(matched).to.equal(false);
    expect(fillSize).to.equal(0n);

    // Remaining quantities stay untouched
    const buyRem = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      (await darkPool.getOrder(0)).encRemaining,
      darkPoolAddr,
      buyer
    );
    expect(buyRem).to.equal(8n);
  });
});
