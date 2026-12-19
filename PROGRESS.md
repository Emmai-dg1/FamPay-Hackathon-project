# Progress

## Phase 2 — passkey account creation and login screen

- **Screen:** centered, responsive sign-up/login card with name input, Parent/Family member selection, create-passkey action, and passkey sign-in.
- **Behavior:** sign-up still uses Smart Account Kit and the existing Vercel relay; sign-in uses the SDK's `connectWallet({ prompt: true })`. The role is a local profile label only; no role permissions are enforced.
- **Deployed; awaiting relay-key setup and account verification:** a server-side Vercel relay restricted to the approved Testnet smart-account deployment.
- **Relay protections:** checks the deployment WASM, shared deployer, WebAuthn verifier, credential-derived address salt, one signer, no constructor policies, one matching authorization entry, Testnet simulation, and a 5 XLM simulated minimum resource-fee limit. OpenZeppelin Channels controls the actual sponsored fee.
- **Needs setup and verification:** add `CHANNELS_API_KEY` to Vercel Production and Preview, redeploy, then create an account from the live link and verify the resulting transaction. No contract ID or transaction hash has been confirmed yet.
- **Not implemented:** transfers, receiving funds, token balances, spending-limit policies, and transaction history.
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
4. Run `npm run dev` and open the URL Vite prints. The screen offers passkey creation and sign-in; creating an account requires the Vercel relay key to be configured.
