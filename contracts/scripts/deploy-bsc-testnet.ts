import { ethers } from "ethers";
import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

dotenv.config();

const OFFICIAL_BSC_TESTNET_CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const OFFICIAL_BSC_TESTNET_USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";

function loadArtifact(solFile: string, contractName: string) {
  const artifactPath = path.join(
    __dirname,
    "..",
    "artifacts",
    "contracts",
    solFile,
    `${contractName}.json`
  );
  if (!fs.existsSync(artifactPath)) {
    throw new Error(`Missing artifact ${artifactPath}. Run 'npm run compile' first.`);
  }
  return JSON.parse(fs.readFileSync(artifactPath, "utf8"));
}

async function main() {
  const rpcUrl =
    process.env.BSC_TESTNET_RPC_URL ||
    "https://data-seed-prebsc-1-s1.binance.org:8545";
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;

  if (!privateKey || privateKey === "0x0000000000000000000000000000000000000000000000000000000000000000") {
    throw new Error("DEPLOYER_PRIVATE_KEY is missing in contracts/.env");
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl, 97);
  const wallet = new ethers.Wallet(privateKey, provider);
  const balance = await provider.getBalance(wallet.address);

  console.log("========================================================");
  console.log("VeilTreasury Live Deployment — BNB Smart Chain Testnet (97)");
  console.log("========================================================");
  console.log(`Deployer: ${wallet.address}`);
  console.log(`Balance:  ${ethers.formatEther(balance)} tBNB`);

  if (balance === 0n) {
    throw new Error("Deployer has 0 tBNB. Fund this wallet on BSC Testnet first.");
  }

  const cUsdcAddress =
    process.env.BSC_TESTNET_CUSDC_ADDRESS || OFFICIAL_BSC_TESTNET_CUSDC;
  console.log(`Target Official Zama cUSDCMock (ERC-7984): ${cUsdcAddress}`);

  // 1. Deploy ConfidentialPayroll
  console.log("\n[1/2] Deploying ConfidentialPayroll (ZamaBscConfig)...");
  const payrollArtifact = loadArtifact("ConfidentialPayroll.sol", "ConfidentialPayroll");
  const payrollFactory = new ethers.ContractFactory(
    payrollArtifact.abi,
    payrollArtifact.bytecode,
    wallet
  );
  const payroll = await payrollFactory.deploy(cUsdcAddress);
  const payrollTx = payroll.deploymentTransaction();
  console.log(`  Tx Hash: ${payrollTx?.hash}`);
  await payroll.waitForDeployment();
  const payrollAddress = await payroll.getAddress();
  console.log(`  ConfidentialPayroll deployed at: ${payrollAddress}`);

  // Verify Zama protocolId on-chain (should be 10001 for Zama Testnet on BSC-97)
  const payrollContract = new ethers.Contract(payrollAddress, payrollArtifact.abi, provider);
  const protocolId = await payrollContract.confidentialProtocolId();
  console.log(`  Verified on-chain Zama confidentialProtocolId(): ${protocolId.toString()}`);

  // 2. Deploy ConfidentialDarkPool
  console.log("\n[2/2] Deploying ConfidentialDarkPool (ZamaBscConfig)...");
  const darkPoolArtifact = loadArtifact("ConfidentialDarkPool.sol", "ConfidentialDarkPool");
  const darkPoolFactory = new ethers.ContractFactory(
    darkPoolArtifact.abi,
    darkPoolArtifact.bytecode,
    wallet
  );
  const darkPool = await darkPoolFactory.deploy(cUsdcAddress);
  const darkPoolTx = darkPool.deploymentTransaction();
  console.log(`  Tx Hash: ${darkPoolTx?.hash}`);
  await darkPool.waitForDeployment();
  const darkPoolAddress = await darkPool.getAddress();
  console.log(`  ConfidentialDarkPool deployed at: ${darkPoolAddress}`);

  const remainingBalance = await provider.getBalance(wallet.address);
  console.log(`\nRemaining Balance: ${ethers.formatEther(remainingBalance)} tBNB`);

  const manifest = {
    network: "bscTestnet",
    chainId: 97,
    deployer: wallet.address,
    deployedAt: new Date().toISOString(),
    zamaProtocolId: Number(protocolId),
    contracts: {
      cUSDC: cUsdcAddress,
      underlyingUSDC: OFFICIAL_BSC_TESTNET_USDC,
      ConfidentialPayroll: payrollAddress,
      ConfidentialDarkPool: darkPoolAddress,
    },
    transactions: {
      ConfidentialPayroll: payrollTx?.hash || "",
      ConfidentialDarkPool: darkPoolTx?.hash || "",
    },
  };

  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "bscTestnet-97.json");
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2));
  console.log(`\nSaved deployment manifest to: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
