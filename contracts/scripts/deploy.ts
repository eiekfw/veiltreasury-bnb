import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const OFFICIAL_BSC_TESTNET_CUSDC = "0xbD875FBC6048461f703691793049Da082CeF9e78";
const OFFICIAL_BSC_TESTNET_USDC = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";

async function main() {
  const [deployer] = await ethers.getSigners();
  const chainId = Number((await ethers.provider.getNetwork()).chainId);

  console.log("========================================================");
  console.log("VeilTreasury Deployment — Zama FHEVM on BNB Smart Chain");
  console.log("========================================================");
  console.log(`Network:  ${network.name} (chainId: ${chainId})`);
  console.log(`Deployer: ${deployer.address}`);

  let cUsdcAddress = process.env.BSC_TESTNET_CUSDC_ADDRESS || "";

  // On BSC Testnet (97), reuse Zama's official cUSDCMock unless explicitly deploying custom
  if (chainId === 97 && process.env.DEPLOY_CUSTOM_CUSDC !== "true") {
    cUsdcAddress = cUsdcAddress || OFFICIAL_BSC_TESTNET_CUSDC;
    console.log(`Using Official Zama cUSDCMock (ERC-7984): ${cUsdcAddress}`);
  } else {
    console.log("Deploying local ConfidentialUSDC (ERC-7984)...");
    const CUsdcFactory = await ethers.getContractFactory("ConfidentialUSDC");
    const cUsdc = await CUsdcFactory.deploy();
    await cUsdc.waitForDeployment();
    cUsdcAddress = await cUsdc.getAddress();
    console.log(`ConfidentialUSDC deployed at: ${cUsdcAddress}`);
  }

  console.log("Deploying ConfidentialPayroll...");
  const PayrollFactory = await ethers.getContractFactory("ConfidentialPayroll");
  const payroll = await PayrollFactory.deploy(cUsdcAddress);
  await payroll.waitForDeployment();
  const payrollAddress = await payroll.getAddress();
  console.log(`ConfidentialPayroll deployed at: ${payrollAddress}`);

  console.log("Deploying ConfidentialDarkPool...");
  const DarkPoolFactory = await ethers.getContractFactory("ConfidentialDarkPool");
  const darkPool = await DarkPoolFactory.deploy(cUsdcAddress);
  await darkPool.waitForDeployment();
  const darkPoolAddress = await darkPool.getAddress();
  console.log(`ConfidentialDarkPool deployed at: ${darkPoolAddress}`);

  const deploymentManifest = {
    network: network.name,
    chainId,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    contracts: {
      cUSDC: cUsdcAddress,
      underlyingUSDC: chainId === 97 ? OFFICIAL_BSC_TESTNET_USDC : "",
      ConfidentialPayroll: payrollAddress,
      ConfidentialDarkPool: darkPoolAddress,
    },
  };

  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${network.name}-${chainId}.json`);
  fs.writeFileSync(outPath, JSON.stringify(deploymentManifest, null, 2));
  console.log(`Saved deployment manifest to: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
