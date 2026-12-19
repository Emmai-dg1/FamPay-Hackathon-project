# Progress

## Phase 2 — smart-account creation and login screen

- **Screen:** centered, responsive account creation/login card with a name input, passkey creation, an Ed25519 recovery-key alternative, and passkey login.
- **Passkey behavior:** account creation uses Smart Account Kit and the existing Vercel relay; login uses the SDK's `connectWallet({ prompt: true })`.
- **Ed25519 behavior:** generates a Testnet signer in the browser, requires the user to save its recovery key, funds the signer through Friendbot, and deploys directly through Stellar RPC. FamPay does not persist or receive the secret.
- **Relay protections:** passkey submissions are restricted by a server-side Vercel relay to the approved Testnet smart-account deployment.
- **Relay protections:** checks the deployment WASM, shared deployer, WebAuthn verifier, credential-derived address salt, one signer, no constructor policies, one matching authorization entry, Testnet simulation, and a 5 XLM simulated minimum resource-fee limit. OpenZeppelin Channels controls the actual sponsored fee.
- **Needs setup and verification:** add `CHANNELS_API_KEY` to Vercel Production and Preview for passkey deployments. Verify an Ed25519 deployment on Testnet. No FamPay account has been confirmed on-chain yet.
- **Not implemented:** Ed25519 sign-in/transaction controls, transfers, receiving funds, token balances, spending-limit policies, and transaction history.
- **Test:** `npm test`, `npm run lint`, and `npm run build`.

## Phase 1 — scaffold

- **Completed:** React + Vite + TypeScript project, initial static welcome screen, and local development command. Phase 2 now extends the app with passkey account creation.
- **At phase 1 completion:** passkey sign-up, smart accounts, testnet contracts, transactions, sponsored fees, spending-limit enforcement, and the wallet dashboard were not implemented.
- **On-chain proof:** none; no contract IDs or transaction hashes exist yet.
- **GitHub:** pushed to the public repository [Emmai-dg1/FamPay-Hackathon-project](https://github.com/Emmai-dg1/FamPay-Hackathon-project).
- **Vercel:** the phase 1 static site was deployed at [fam-pay-hackathon-project.vercel.app](https://fam-pay-hackathon-project.vercel.app/); the current deployment includes the phase 2 passkey UI and API function.

### Test the current phase locally

1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Run `npm test`, `npm run lint`, and `npm run build`.
4. Run `npm run dev` and open the URL Vite prints. Passkey account creation requires the Vercel relay key; the Ed25519 option uses Testnet Friendbot and RPC and requires the user to save its recovery key.
