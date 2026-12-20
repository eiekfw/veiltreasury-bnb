# VeilTreasury

**Confidential Enterprise Payroll & Sealed-Bid OTC Dark Pool on BNB Smart Chain**  
*Built for the BNB Chain Privacy Hackathon (Dec 2026 – Jan 2027) — Zama Track ($10,000)*

![VeilTreasury — Confidential Payroll & Sealed-Bid OTC Dark Pool](./demo/veiltreasury-cover.png)

- **Live Web App (Vercel)**: https://veiltreasury-bnb.vercel.app
- **Demo Video & Launch Post (X)**: https://x.com/eason930924/status/2134700807895617729
- **Public GitHub Repository**: https://github.com/eiekfw/veiltreasury-bnb
- **BSC Testnet Contracts (Chain ID `97`)**: [`ConfidentialPayroll`](https://testnet.bscscan.com/address/0xAD1cE57C97b3291b4241f1bF687146e2c7901C8d) · [`ConfidentialDarkPool`](https://testnet.bscscan.com/address/0x13FcD24bdcD8aFA4039385E370Df8bFFc28eBF9F)

VeilTreasury enables Web3 organizations, DAOs, and institutional desks on BNB Smart Chain to rebalance treasury assets and run recurring payroll **without exposing salaries, reserve balances, OTC block sizes, or limit prices** on public block explorers.

Powered natively by **Zama FHEVM (`@fhevm/solidity` + `ZamaBscConfig`)**, **OpenZeppelin Confidential Tokens (`ERC-7984`)**, and the unified **`@zama-fhe/sdk`** targeting **BNB Smart Chain Testnet (Chain ID `97`)**.

---

## Why Confidentiality Is Core Here

On public EVM chains, operating a corporate treasury creates severe operational vulnerabilities:
1. **Exposed Compensation Graphs**: Public BEP-20 payroll exposes every team member's salary, bonus, and wallet balance to competitors, headhunters, and attackers.
2. **Pre-Trade MEV & Sandwich Attacks**: When a treasury sells BNB or governance tokens to fund payroll, public DEX swaps and visible orderbooks telegraph block sizes to front-runners.
3. **All-or-Nothing Privacy Breaks Compliance**: Pure mixers prevent legitimate tax and financial auditing without leaking individual salaries.

VeilTreasury solves all three directly on-chain using **Fully Homomorphic Encryption (FHE)**:
- **Homomorphic Solvency & Branchless Payroll (`ConfidentialPayroll.sol`)**: Sums active encrypted salaries via `FHE.add`, checks vault solvency via `FHE.ge`, and pays via branchless `FHE.select` + `ERC7984.confidentialTransfer`. Even an underfunded payroll run settles cleanly as encrypted `0` without reverting—eliminating revert-based balance side channels.
- **Selective Compliance Disclosure via Zama ACL**: CFOs can call `grantRunAuditAccess(runId, auditor)` (`FHE.allow`) so an external auditor decrypts **only** the aggregate cycle spend and solvency boolean—while individual employee salaries stay cryptographically sealed. Employees can also grant selective proof-of-income via `grantEmployeeAuditAccess`.
- **Homomorphic Sealed-Bid OTC Dark Pool (`ConfidentialDarkPool.sol`)**: Traders submit encrypted limit prices (`euint64`) and quantities (`euint64`). Matching evaluates `FHE.ge(buyPrice, sellPrice)`, computes fill size via `FHE.min`, clears at the midpoint `(buy + sell) >> 1` via `FHE.shr`, updates residual depth via `FHE.sub`, and optionally settles notional value atomically in `ERC-7984` `cUSDC`.

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["Next.js Institutional Terminal (web/)"]
    UI["4-Perspective ACL X-Ray UI<br/>(BscScan / CFO / Employee / Auditor)"]
    SDK["@zama-fhe/sdk (web WASM worker)<br/>Encrypt euint64 + ZKPoK / EIP-712 Decrypt"]
  end

  subgraph BSC["BNB Smart Chain Testnet (Chain ID 97)"]
    CUSDC["Zama cUSDCMock (ERC-7984)<br/>0xbD87...9e78"]
    PAY["ConfidentialPayroll.sol<br/>(ZamaBscConfig)"]
    DP["ConfidentialDarkPool.sol<br/>(ZamaBscConfig)"]
    COPRO["Zama FHEVM Coprocessor<br/>0x24f6...ce08"]
    ACL["Zama ACL Contract<br/>0x9Ada...ac36"]
  end

  UI --> SDK
  SDK -->|"externalEuint64 + inputProof"| PAY
  SDK -->|"externalEuint64 + inputProof"| DP
  PAY <-->|"FHE.add / ge / select / sub"| COPRO
  DP <-->|"FHE.ge / min / shr / mul / sub"| COPRO
  PAY -->|"FHE.allowTransient + confidentialTransfer"| CUSDC
  DP -->|"Atomic ERC-7984 Settlement"| CUSDC
  PAY -->|"FHE.allow (Selective Compliance)"| ACL
  ACL -->|"EIP-712 KMS User Decrypt"| SDK
```

---

## Verified BNB Smart Chain Testnet (Chain ID `97`) Contracts

### Live VeilTreasury Deployments (Verified `confidentialProtocolId() == 10001`)

| Contract | BSC Testnet Address | BscScan |
|---|---|---|
| **`ConfidentialPayroll`** | `0xAD1cE57C97b3291b4241f1bF687146e2c7901C8d` | [View Contract](https://testnet.bscscan.com/address/0xAD1cE57C97b3291b4241f1bF687146e2c7901C8d) · [Deploy Tx](https://testnet.bscscan.com/tx/0x1a7ff0331a517d0b1ebac6624e4840f0f6c97785bfcb32e0a609949c584a24e0) |
| **`ConfidentialDarkPool`** | `0x13FcD24bdcD8aFA4039385E370Df8bFFc28eBF9F` | [View Contract](https://testnet.bscscan.com/address/0x13FcD24bdcD8aFA4039385E370Df8bFFc28eBF9F) · [Deploy Tx](https://testnet.bscscan.com/tx/0x5a16acb7a585537a98b4dcb0e81560f5fed87f4b7ef2d9bedbe3c5d3b0b35954) |

### Official Zama FHEVM Protocol Infrastructure (BSC Testnet)

| Component | Address | Role |
|---|---|---|
| **Zama `cUSDCMock` (ERC-7984)** | `0xbD875FBC6048461f703691793049Da082CeF9e78` | Confidential settlement stablecoin |
| **Zama `USDCMock` (ERC-20)** | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` | Underlying public wrapper asset |
| **Zama Wrappers Registry** | `0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43` | ERC-20 ↔ ERC-7984 discovery |
| **Zama ACL Contract** | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` | On-chain FHE decryption permissions |
| **Zama FHEVM Coprocessor** | `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` | Homomorphic arithmetic execution |
| **Zama KMS Verifier** | `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` | Threshold decryption verification |
| **Zama Testnet Relayer** | `https://relayer.testnet.zama.org` | Ciphertext input & user decryption relayer |

---

## Repository Structure

```text
├── contracts/                   # Hardhat + @fhevm/hardhat-plugin + @fhevm/solidity (ZamaBscConfig)
│   ├── contracts/
│   │   ├── ConfidentialPayroll.sol
│   │   ├── ConfidentialDarkPool.sol
│   │   └── ConfidentialUSDC.sol
│   ├── deployments/             # Verified BSC Testnet (Chain ID 97) deployment manifest
│   ├── scripts/                 # BSC Testnet deployer & typed ABI exporter
│   └── test/                    # Local FHEVM mock test suite (4/4 passing)
├── web/                         # Next.js 15 App Router + Tailwind v4 + wagmi/viem + @zama-fhe/sdk
│   └── src/
│       ├── app/
│       ├── components/          # Swiss Security-Print Ledger, Redaction Bars, Obsidian BscScan X-Ray
│       └── lib/                 # @zama-fhe/sdk BSC Testnet client, wagmi config, ABIs
├── demo/                        # 1080p keynote cover image, SRT subtitles & local MP4 export
├── docs/                        # Hackathon brief & submission kit
├── LICENSE                      # MIT License
└── README.md
```

---

## Quick Start

### 1. Compile & Run Local Zama FHEVM Unit Tests

```bash
cd contracts
npm install --legacy-peer-deps
npm run compile
npm test
```

Verified FHEVM test suite covers:
- Encrypted treasury deposits (`FHE.fromExternal` + `ERC7984.confidentialTransferFrom` + `FHE.add`)
- Homomorphic payroll disbursement & strict Zama ACL enforcement (blocking unauthorized auditors/observers)
- Underfunded payroll branchless zero-settlement (`FHE.ge` + `FHE.select`, zero balance leakage)
- Sealed-bid OTC crossing match at midpoint (`(buy + sell) >> 1`) + atomic `ERC-7984` settlement
- Non-crossing OTC order branchless zero-fill with untouched residual depth

### 2. Deploy to BNB Smart Chain Testnet (Chain ID `97`)

```bash
cd contracts
cp .env.example .env
# Add your funded BSC Testnet DEPLOYER_PRIVATE_KEY (get tBNB from BNB Chain Faucet)
npm run deploy:bscTestnet
npm run export-abi
```

### 3. Run the Next.js Confidential Terminal Locally

```bash
cd web
npm install --legacy-peer-deps
cp .env.example .env.local
# Optional: paste your deployed NEXT_PUBLIC_PAYROLL_ADDRESS & NEXT_PUBLIC_DARKPOOL_ADDRESS
npm run dev
```

Open `http://localhost:3000`. Use the top **ACL Perspective** bar to toggle live between:
- **Public BscScan** — raw `0x…` `euint64` ciphertext handles only
- **CFO / Treasury** — decrypted vault reserve, payroll roster, and audit grant controls
- **Employee (Alice)** — decrypts only her own paystub and OTC order; peers stay sealed
- **External Auditor** — decrypts only aggregate run totals & solvency proof after CFO grants ACL

---

## License

MIT — see [LICENSE](./LICENSE).
