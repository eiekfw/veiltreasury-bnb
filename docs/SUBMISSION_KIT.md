# VeilTreasury — HackQuest & X Submission Kit (BNB Chain Privacy Hackathon)

## 1. HackQuest Project Metadata
- **Project Name**: VeilTreasury
- **Target Track**: **Zama ($10,000)** — Confidential Onchain Finance on BNB Smart Chain Testnet (FHEVM + ERC-7984)
- **One-Line Tagline**: Confidential enterprise payroll & MEV-resistant sealed-bid OTC dark pool on BNB Smart Chain, powered by Zama FHEVM and ERC-7984.
- **Tech Stack**: Solidity 0.8.27, `@fhevm/solidity` (`ZamaBscConfig`), `@openzeppelin/confidential-contracts` (`ERC7984`), `@fhevm/hardhat-plugin`, Next.js 15, TypeScript, Tailwind CSS v4, `wagmi`, `viem`, `@zama-fhe/sdk` (`bscTestnet`).

---

## 2. Concise 2-Minute Demo Video Storyboard
1. **0:00 – 0:25 | The Problem & Hook**: Show a corporate treasury on public BSC exposing employee salaries and getting front-run on large OTC swaps. Introduce **VeilTreasury** on BNB Smart Chain Testnet (`Chain ID 97`).
2. **0:25 – 0:55 | Live 4-Perspective ACL X-Ray**:
   - Start in **Confidential Payroll** (`CFO / Treasury` view) showing decrypted salaries.
   - Click **`Public BscScan`** — watch every salary, payout, and vault reserve turn into live `0x…000500` `euint64` ciphertext handles.
   - Click **`Employee (Alice)`** — Alice sees only her own `$9,200` salary; peers stay `Peer ACL Sealed`.
   - Click **`External Auditor`** — Auditor decrypts Run #0 aggregate spend (`$36,900`) & solvency (`Solvent (true)`), while every individual salary stays `No Auditor Grant`.
3. **0:55 – 1:20 | Homomorphic Payroll & Branchless Solvency**:
   - Switch back to **CFO / Treasury**, click **`Execute Payroll Run`**.
   - Show the **Zama FHE Coprocessor Execution Trace** (`FHE.add` → `FHE.ge` → branchless `FHE.select` → `ERC7984.confidentialTransfer`).
   - Run a second cycle when vault reserves are insufficient to show branchless `$0` settlement with zero revert leakage!
4. **1:20 – 1:45 | Sealed-Bid OTC Dark Pool**:
   - Open **OTC Dark Pool**, run **`Run Homomorphic Match`** on Buy #0 (`$632 × 40`) vs Sell #1 (`$618 × 25`).
   - Show midpoint clearing (`$625.00`, `25 units`, `$15,625.00` notional settled atomically in `cUSDC`) with residual depth updated homomorphically (`15 / 40` remaining).
5. **1:45 – 2:00 | Real BSC Testnet Wiring & Closing**:
   - Open **Treasury & Shielding**, point to verified Zama BSC Testnet addresses (`cUSDCMock`, `Coprocessor`, `ACL`, `KMSVerifier`) and Hardhat FHEVM test results (`4 passing`).

---

## 3. Ready-to-Post X (Twitter) Announcement
> Introducing **VeilTreasury** — Confidential Enterprise Payroll & Sealed-Bid OTC Dark Pool on @BNBCHAIN, built with @zama_fhe FHEVM (`ZamaBscConfig`) & ERC-7984 for the #BNBPrivacyHackathon!
>
> Public blockchains break real-world treasury ops: salaries leak on-chain, OTC swaps get front-run, and mixers break compliance.
>
> With VeilTreasury on BSC Testnet (Chain ID 97):
> - Encrypted `euint64` salaries & branchless `FHE.select` payroll runs (zero revert-based balance leaks)
> - Selective Compliance ACL (`FHE.allow`) — auditors verify aggregate payroll spend without ever seeing individual pay
> - Sealed-Bid OTC Dark Pool — homomorphic order crossing (`FHE.ge`), midpoint clearing (`(buy+sell) >> 1`), and atomic `cUSDC` settlement
>
> Try the live 4-perspective ACL X-Ray demo (Public BscScan vs CFO vs Employee vs Auditor):
> https://veiltreasury-bnb.vercel.app
> GitHub: https://github.com/eiekfw/veiltreasury-bnb
>
> @BNBCHAIN @zama_fhe @HackQuest_ #BNBChain #FHE #ERC7984 #Web3Privacy

---

## 4. Remaining Deployment Checklist Before Jan 15, 2027
- [x] Fund a BSC Testnet deployer wallet with tBNB (`0x00444b8b27873Ff0899F0C71D073Bc0162C5283D`).
- [x] Deployed `ConfidentialPayroll` (`0xAD1cE57C97b3291b4241f1bF687146e2c7901C8d`) and `ConfidentialDarkPool` (`0x13FcD24bdcD8aFA4039385E370Df8bFFc28eBF9F`) on BSC Testnet targeting official Zama `cUSDCMock` (`0xbD875FBC6048461f703691793049Da082CeF9e78`).
- [x] Push repository to a public GitHub repo (`https://github.com/eiekfw/veiltreasury-bnb`).
- [x] Deploy `web/` to Vercel (`https://veiltreasury-bnb.vercel.app`, public access enabled).
- [x] Record 1080p narrated + subtitled demo video (`demo/veiltreasury-demo-1080p.mp4`) & standalone cover (`demo/veiltreasury-cover.png`).
- [x] Post on X (`https://x.com/eason930924/status/2134700807895617729`).
- [ ] Submit on HackQuest before `2027-01-16 07:59 GMT+8`.
