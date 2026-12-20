import * as fs from "fs";
import * as path from "path";

const ARTIFACTS_ROOT = path.join(__dirname, "..", "artifacts", "contracts");
const WEB_CONTRACTS_DIR = path.join(__dirname, "..", "..", "web", "src", "lib", "contracts");

const CONTRACTS = [
  { file: "ConfidentialUSDC.sol", name: "ConfidentialUSDC" },
  { file: "ConfidentialPayroll.sol", name: "ConfidentialPayroll" },
  { file: "ConfidentialDarkPool.sol", name: "ConfidentialDarkPool" },
];

function main() {
  fs.mkdirSync(WEB_CONTRACTS_DIR, { recursive: true });

  const exportsMap: Record<string, unknown> = {};
  for (const c of CONTRACTS) {
    const artifactPath = path.join(ARTIFACTS_ROOT, c.file, `${c.name}.json`);
    if (!fs.existsSync(artifactPath)) {
      throw new Error(`Missing artifact: ${artifactPath}. Run 'npm run compile' first.`);
    }
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    exportsMap[c.name] = artifact.abi;
  }

  const tsContent = `// Auto-generated from Hardhat artifacts via contracts/scripts/export-abi.ts
export const CONFIDENTIAL_USDC_ABI = ${JSON.stringify(exportsMap.ConfidentialUSDC, null, 2)} as const;

export const CONFIDENTIAL_PAYROLL_ABI = ${JSON.stringify(exportsMap.ConfidentialPayroll, null, 2)} as const;

export const CONFIDENTIAL_DARKPOOL_ABI = ${JSON.stringify(exportsMap.ConfidentialDarkPool, null, 2)} as const;
`;

  const outFile = path.join(WEB_CONTRACTS_DIR, "abis.ts");
  fs.writeFileSync(outFile, tsContent, "utf8");
  console.log(`Exported ABIs to ${outFile}`);
}

main();
