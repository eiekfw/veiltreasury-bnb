import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";

describe("ConfidentialPayroll (Zama FHEVM + ERC-7984)", function () {
  async function deployFixture() {
    const [cfo, alice, bob, auditor] = await ethers.getSigners();

    const CUsdc = await ethers.getContractFactory("ConfidentialUSDC");
    const cUsdc = await CUsdc.deploy();
    await cUsdc.waitForDeployment();
    const cUsdcAddr = await cUsdc.getAddress();

    const Payroll = await ethers.getContractFactory("ConfidentialPayroll");
    const payroll = await Payroll.deploy(cUsdcAddr);
    await payroll.waitForDeployment();
    const payrollAddr = await payroll.getAddress();

    // Mint 100,000 cUSDC (6 decimals) to CFO
    await cUsdc.mint(cfo.address, 100_000_000_000n);

    // Authorize ConfidentialPayroll as ERC-7984 operator for CFO
    const until = Math.floor(Date.now() / 1000) + 86400 * 30;
    await cUsdc.connect(cfo).setOperator(payrollAddr, until);

    return { cUsdc, cUsdcAddr, payroll, payrollAddr, cfo, alice, bob, auditor };
  }

  it("deposits encrypted treasury funds, runs homomorphic payroll, and enforces Zama ACL", async function () {
    const { cUsdc, cUsdcAddr, payroll, payrollAddr, cfo, alice, bob, auditor } = await deployFixture();

    // 1. CFO deposits 25,000 cUSDC encrypted into payroll vault
    const depositAmount = 25_000_000_000n;
    const encDeposit = await fhevm
      .createEncryptedInput(payrollAddr, cfo.address)
      .add64(depositAmount)
      .encrypt();

    await payroll.connect(cfo).depositTreasury(encDeposit.handles[0], encDeposit.inputProof);

    const encVaultBal = await payroll.getTreasuryBalance();
    const clearVaultBal = await fhevm.userDecryptEuint(FhevmType.euint64, encVaultBal, payrollAddr, cfo);
    expect(clearVaultBal).to.equal(depositAmount);

    // 2. CFO adds Alice ($8,500) and Bob ($6,500) with encrypted salaries
    const aliceSalary = 8_500_000_000n;
    const bobSalary = 6_500_000_000n;

    const encAliceSal = await fhevm.createEncryptedInput(payrollAddr, cfo.address).add64(aliceSalary).encrypt();
    await payroll.connect(cfo).addEmployee(alice.address, "Lead Protocol Engineer", encAliceSal.handles[0], encAliceSal.inputProof);

    const encBobSal = await fhevm.createEncryptedInput(payrollAddr, cfo.address).add64(bobSalary).encrypt();
    await payroll.connect(cfo).addEmployee(bob.address, "ZK Security Researcher", encBobSal.handles[0], encBobSal.inputProof);

    // 3. Execute homomorphic payroll cycle
    await payroll.connect(cfo).executePayrollRun("2026-12 Biweekly");

    // 4. Verify encrypted vault balance reduced to 10,000 cUSDC
    const remainingHandle = await payroll.getTreasuryBalance();
    const remainingClear = await fhevm.userDecryptEuint(FhevmType.euint64, remainingHandle, payrollAddr, cfo);
    expect(remainingClear).to.equal(10_000_000_000n);

    // 5. Verify Alice & Bob received exact confidential cUSDC payouts
    const aliceTokenHandle = await cUsdc.confidentialBalanceOf(alice.address);
    const aliceClearBal = await fhevm.userDecryptEuint(FhevmType.euint64, aliceTokenHandle, cUsdcAddr, alice);
    expect(aliceClearBal).to.equal(aliceSalary);

    const bobTokenHandle = await cUsdc.confidentialBalanceOf(bob.address);
    const bobClearBal = await fhevm.userDecryptEuint(FhevmType.euint64, bobTokenHandle, cUsdcAddr, bob);
    expect(bobClearBal).to.equal(bobSalary);

    // 6. Verify PayrollRun aggregate spend & solvency boolean
    const run = await payroll.getPayrollRun(0);
    const clearTotal = await fhevm.userDecryptEuint(FhevmType.euint64, run.encryptedTotalDisbursed, payrollAddr, cfo);
    const clearSolvent = await fhevm.userDecryptEbool(run.encryptedSolvencyPassed, payrollAddr, cfo);
    expect(clearTotal).to.equal(aliceSalary + bobSalary);
    expect(clearSolvent).to.equal(true);

    // 7. Selective Compliance Disclosure: Grant Auditor access ONLY to run aggregate total
    await payroll.connect(cfo).grantRunAuditAccess(0, auditor.address);
    const auditorTotal = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      run.encryptedTotalDisbursed,
      payrollAddr,
      auditor
    );
    expect(auditorTotal).to.equal(aliceSalary + bobSalary);

    // Auditor must NOT be able to decrypt Alice's private salary without explicit grant
    const aliceInfo = await payroll.getEmployeeInfo(alice.address);
    let auditorFailed = false;
    try {
      await fhevm.userDecryptEuint(FhevmType.euint64, aliceInfo.encryptedSalary, payrollAddr, auditor);
    } catch {
      auditorFailed = true;
    }
    expect(auditorFailed).to.equal(true);
  });

  it("handles underfunded payroll branchlessly without leaking treasury balance via revert", async function () {
    const { payroll, payrollAddr, cfo, alice } = await deployFixture();

    // Deposit only 2,000 cUSDC
    const encDeposit = await fhevm.createEncryptedInput(payrollAddr, cfo.address).add64(2_000_000_000n).encrypt();
    await payroll.connect(cfo).depositTreasury(encDeposit.handles[0], encDeposit.inputProof);

    // Register employee with 5,000 cUSDC salary (> treasury)
    const encSal = await fhevm.createEncryptedInput(payrollAddr, cfo.address).add64(5_000_000_000n).encrypt();
    await payroll.connect(cfo).addEmployee(alice.address, "Staff Cryptographer", encSal.handles[0], encSal.inputProof);

    // Execute payroll — succeeds without reverting, pays 0 branchlessly
    await payroll.connect(cfo).executePayrollRun("2027-01 Underfunded Test");

    const run = await payroll.getPayrollRun(0);
    const clearSolvent = await fhevm.userDecryptEbool(run.encryptedSolvencyPassed, payrollAddr, cfo);
    const clearDisbursed = await fhevm.userDecryptEuint(FhevmType.euint64, run.encryptedTotalDisbursed, payrollAddr, cfo);
    const remainingClear = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      await payroll.getTreasuryBalance(),
      payrollAddr,
      cfo
    );

    expect(clearSolvent).to.equal(false);
    expect(clearDisbursed).to.equal(0n);
    expect(remainingClear).to.equal(2_000_000_000n);
  });
});
