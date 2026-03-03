{
  "name": "chaincred",
  "version": "0.1.0",
  "description": "On-chain reputation and verifiable credentials for autonomous AI agents on Base",
  "private": true,
  "scripts": {
    "dev": "concurrently \"npm run dev --prefix backend\" \"npm run dev --prefix frontend\"",
    "build": "npm run build --prefix sdk && npm run build --prefix frontend",
    "test": "npm run test --prefix contracts"
  },
  "devDependencies": { "concurrently": "^8.2.2" },
  "keywords": ["base", "erc-8004", "x402", "reputation", "verifiable-credentials", "ai-agents"],
  "license": "MIT"
}
