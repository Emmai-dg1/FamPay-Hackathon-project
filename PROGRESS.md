# Progress

## Phase 1 — scaffold

- **Works:** React + Vite + TypeScript project, responsive welcome screen, local development command.
- **Not implemented or mocked:** passkey sign-up, smart accounts, testnet contracts, transactions, sponsored fees, spending-limit enforcement, and wallet dashboard. No transaction or account behavior is simulated.
- **On-chain proof:** none; no contract IDs or transaction hashes exist yet.
- **GitHub:** pushed to the public repository [Emmai-dg1/FamPay-Hackathon-project](https://github.com/Emmai-dg1/FamPay-Hackathon-project).
- **Vercel:** phase 1 static site deployed at [fam-pay-hackathon-project.vercel.app](https://fam-pay-hackathon-project.vercel.app/). No environment variables are required yet; no serverless functions exist in this phase.

### Test locally

1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Run `npm run dev` and open the URL Vite prints.
4. Confirm the page says “Phase 1 scaffold” and that it does not claim a wallet is connected.
