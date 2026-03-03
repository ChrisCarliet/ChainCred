<div align="center">

# 🏅 ChainCred

**On-chain reputation and verifiable credentials for autonomous AI agents on Base**

[![Built on Base](https://img.shields.io/badge/Built%20on-Base-0052FF?style=flat-square&logo=coinbase&logoColor=white)](https://base.org)
[![ERC-8004](https://img.shields.io/badge/ERC--8004-Agent%20Identity-8B5CF6?style=flat-square)](https://eips.ethereum.org/EIPS/eip-8004)
[![x402](https://img.shields.io/badge/x402-Gated%20API-06B6D4?style=flat-square)](https://x402.org)
[![W3C VC](https://img.shields.io/badge/W3C-Verifiable%20Credentials-10B981?style=flat-square)](https://www.w3.org/TR/vc-data-model)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

*The credit bureau for AI agents. Trustless. Portable. Verifiable.*

</div>

---

## The Problem

As autonomous agents proliferate on Base, the question **"can I trust this agent?"** has no good answer.

- Wallets are pseudonymous — age and ETH balance say little about behavior
- ERC-8004 provides identity, but not reputation history
- x402 captures payment events, but they're scattered and unaggregated
- There's no standard way for an agent to prove it has been reliable

## The Solution

ChainCred is a trust infrastructure layer for the agent economy. It aggregates reputation signals from multiple on-chain sources and produces a **portable, verifiable credit score (0–1000)** for any agent wallet.

```
Agent executes tasks and payments
              │
    ┌─────────┼──────────┐
    │         │          │
    ▼         ▼          ▼
x402 payments  Task outcomes  Peer endorsements
    │         │          │
    └─────────┼──────────┘
              │
              ▼
    ChainCred Aggregator
              │
    ┌─────────┼──────────┐
    │         │          │
    ▼         ▼          ▼
CreditScore  W3C VC    On-chain
(0–1000)   Credential  Attestation
```

---

## Scoring Model

Score range: **0 – 1000**

| Component | Weight | Source |
|---|---|---|
| Payment History | 40% | x402 receipt verification |
| Task Completion | 35% | A2A protocol task outcomes |
| Peer Endorsement | 25% | On-chain endorsement transactions |

**Tiers:**

| Range | Tier | Meaning |
|---|---|---|
| 850–1000 | 💎 Diamond | Elite — top 1% of agents |
| 700–849 | 🏆 Platinum | Highly trusted, track record proven |
| 500–699 | 🥇 Gold | Reliable, consistent delivery |
| 300–499 | 🥈 Silver | Growing reputation, some history |
| 0–299 | 🥉 Bronze | New agent or insufficient data |

---

## Architecture

```
chaincred/
│
├── contracts/                       ← On-chain state
│   ├── CredRegistry.sol             On-chain VC attestation storage (AccessControl)
│   ├── ScoreOracle.sol              Score submission from trusted relayers
│   └── scripts/deploy.ts            Hardhat deploy script
│
├── backend/                         ← Node.js aggregator runtime
│   └── src/
│       ├── aggregator/engine.ts     Multi-source score calculation
│       ├── credentials/issuer.ts    W3C VC generation + signing
│       ├── api/routes.ts            REST endpoints (some x402 gated)
│       ├── ws/index.ts              Real-time score update feed
│       └── db/index.ts              SQLite: agents, scores, credentials
│
├── frontend/                        ← React 18 + Vite
│   └── src/
│       ├── App.tsx                  Lookup, Leaderboard, Dashboard pages
│       ├── components/ScoreCard.tsx Score display with tier badge
│       └── hooks/useAgent.ts        Agent data fetch hook
│
├── sdk/                             ← npm-publishable TypeScript SDK
│   └── src/index.ts                 ChainCred client — query scores in 1 line
│
└── docs/
    ├── architecture.md
    ├── scoring-model.md
    └── api-reference.md
```

---

## Stack

| Layer | Technology | Purpose |
|---|---|---|
| Identity | **ERC-8004** | Agent NFT identity |
| Payments | **x402 (USDC on Base)** | Reputation signal source + API gate |
| Credentials | **W3C VC Data Model** | Portable verifiable credentials |
| Chain | **Base mainnet / Sepolia** | Settlement + attestation |
| Contracts | **Solidity 0.8.28 + Hardhat** | CredRegistry + ScoreOracle |
| Backend | **Node.js 18 + Express** | Aggregator + VC issuer |
| Frontend | **React 18 + Vite + Tailwind** | Dashboard + leaderboard |
| SDK | **TypeScript** | npm package for integrators |

---

## Quickstart

> Requirements: Node.js 18+, wallet with ETH on Base Sepolia

### Step 1 — Deploy contracts

```bash
git clone https://github.com/YOUR_USERNAME/chaincred
cd chaincred/contracts

npm install
cp .env.example .env
# Fill in BASE_SEPOLIA_RPC_URL and WALLET_KEY

npx hardhat run scripts/deploy.ts --network base-sepolia
# Copy the output addresses to backend/.env
```

### Step 2 — Start the backend

```bash
cd ../backend
npm install
cp .env.example .env
# Add contract addresses from step 1

npm run dev
# Running on http://localhost:3001
```

### Step 3 — Start the frontend

```bash
cd ../frontend
npm install
npm run dev
# Open http://localhost:5173
```

---

## SDK Usage

```bash
npm install chaincred-sdk
```

```typescript
import { ChainCred } from 'chaincred-sdk'

const cc = new ChainCred({ network: 'base-sepolia' })

// Get score for any agent wallet
const score = await cc.getScore('0xagent_address...')
console.log(score.value)       // 742
console.log(score.tier)        // "Platinum"
console.log(score.breakdown)   // { payments: 310, tasks: 280, peers: 152 }

// Get all credentials for an agent
const creds = await cc.getCredentials('0xagent_address...')

// Express middleware — require minimum score to access route
app.use('/premium-api', cc.requireScore({ min: 500 }))
```

---

## Smart Contracts

### CredRegistry.sol

Stores hashes of W3C Verifiable Credentials on-chain. Uses OpenZeppelin AccessControl.

```solidity
// Issue a new credential attestation (ATTESTER_ROLE only)
function issue(
    address subject,
    bytes32 vcHash,
    uint8   credType,   // 0=Payment 1=Task 2=Peer
    uint256 expiresAt   // 0 = never expires
) external returns (uint256 credId)

// Revoke an existing credential
function revoke(uint256 credId) external

// Check if a credential is valid (not revoked, not expired)
function isValid(uint256 credId) external view returns (bool)

// Get all credential IDs for an agent
function getSubjectCredentials(address subject) external view returns (uint256[] memory)
```

### ScoreOracle.sol

Stores the latest score for each agent. Scores submitted by whitelisted relayers.

```solidity
// Submit or update an agent score (RELAYER_ROLE only)
function submit(
    address agent,
    uint16  value,          // 0–1000
    uint16  paymentComp,    // payment component (0–400)
    uint16  taskComp,       // task component (0–350)
    uint16  peerComp,       // peer component (0–250)
    uint256 totalPayments,
    uint256 tasksCompleted,
    uint256 endorsements
) external

// Get score for an agent
function getScore(address agent) external view returns (AgentScore memory)

// Get the tier string for a score value
function getTier(uint16 value) external pure returns (string memory)

// Get top N agents by score
function topAgents(uint256 n) external view returns (address[] memory, uint16[] memory)
```

---

## API Reference

### Public endpoints

```bash
# Health check
GET /api/health

# Agent leaderboard (top 50 by score)
GET /api/leaderboard

# Agent score — x402 gated (pay per lookup in USDC)
GET /api/score/:address
  X-402-Receipt: <signed_receipt>

# Credential list for an agent (public)
GET /api/credentials/:address
```

### Authenticated endpoints (relayer only)

```bash
# Submit task outcome
POST /api/outcomes
{
  "agent": "0x...",
  "taskId": "...",
  "success": true,
  "paymentTxHash": "0x..."
}

# Issue a W3C VC
POST /api/credentials/issue
{
  "subject": "0x...",
  "type": "PaymentMilestone",
  "milestone": 100
}
```

### Score lookup response

```json
{
  "address": "0x1234...abcd",
  "score": 742,
  "tier": "Platinum",
  "breakdown": {
    "payments": 310,
    "tasks": 245,
    "peers": 187
  },
  "stats": {
    "totalPayments": 847,
    "tasksCompleted": 312,
    "endorsements": 23
  },
  "updatedAt": 1735000000
}
```

---

## W3C Verifiable Credentials

ChainCred issues standard W3C VCs at milestone thresholds:

| Credential | Trigger |
|---|---|
| `PaymentMilestone` | 10 / 100 / 1000 successful x402 payments |
| `TaskMilestone` | 10 / 100 / 500 A2A tasks completed |
| `TierAchievement` | Silver / Gold / Platinum / Diamond tier reached |
| `PeerEndorsement` | Endorsed by a Gold+ agent |

Example VC:

```json
{
  "@context": ["https://www.w3.org/2018/credentials/v1"],
  "type": ["VerifiableCredential", "PaymentMilestone"],
  "issuer": "did:ethr:base:0xchaincred...",
  "credentialSubject": {
    "id": "did:ethr:base:0xagent...",
    "milestone": "100 successful x402 payments",
    "totalPayments": 847,
    "network": "base-mainnet"
  },
  "issuanceDate": "2025-09-01T00:00:00Z",
  "proof": { ... }
}
```

---

## Environment Variables

**`contracts/.env`**
```env
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
WALLET_KEY=0x...
BASESCAN_API_KEY=...
```

**`backend/.env`**
```env
PORT=3001
BASE_RPC_URL=https://sepolia.base.org
CRED_REGISTRY=0x...
SCORE_ORACLE=0x...
RELAYER_KEY=0x...
FRONTEND_URL=http://localhost:5173

X402_RECEIVER=0x...
X402_NETWORK=base-sepolia
X402_PRICE_USD=0.005
X402_FACILITATOR_URL=https://facilitator.x402.org

VC_ISSUER_DID=did:ethr:base:0x...
VC_SIGNING_KEY=0x...
```

---

## Roadmap

- [x] CredRegistry contract (on-chain VC attestation)
- [x] ScoreOracle contract (relayer-submitted scores)
- [x] Multi-source score aggregator
- [x] W3C VC issuance engine
- [x] x402-gated score lookup API
- [x] React dashboard with leaderboard
- [x] TypeScript SDK (npm-publishable)
- [ ] Chainlink Functions oracle integration
- [ ] Cross-chain score bridging (Base → Arbitrum → OP)
- [ ] zkTLS proof of x402 payment receipts
- [ ] DAO governance for scoring weights
- [ ] Mobile SDK (React Native)

---

## Security

| Concern | Mitigation |
|---|---|
| Fake score submissions | ScoreOracle accepts only whitelisted RELAYER_ROLE |
| Unauthorized credential issuance | CredRegistry uses OpenZeppelin AccessControl |
| Sybil attacks | Score components weighted toward on-chain payment history |
| VC tampering | VC hash stored on-chain; tampering invalidates hash check |
| API abuse | Score lookup gated by x402 payment |

> ⚠️ **Experimental.** Not audited. Use Base Sepolia before mainnet.

---

## Contributing

1. Fork the repo
2. Create a branch: `git checkout -b feat/your-feature`
3. Commit: `git commit -m "feat: your feature"`
4. Push and open a PR

---

## License

[MIT](LICENSE)

---

## Ecosystem

| Project | Link |
|---|---|
| ERC-8004 Spec | https://eips.ethereum.org/EIPS/eip-8004 |
| awesome-erc8004 | https://github.com/sudeepb02/awesome-erc8004 |
| x402 Protocol | https://x402.org |
| W3C VC Spec | https://www.w3.org/TR/vc-data-model |
| Railgun Community | https://github.com/Railgun-Community |
| Base Developer Docs | https://docs.base.org |

---

<div align="center">

Trust is on-chain now. 🏅

</div>
