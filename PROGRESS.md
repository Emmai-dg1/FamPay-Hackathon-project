# Progress

## Phase 2 — smart-account creation, login, and dashboard

- **Screen:** responsive account card with Ed25519 account creation, recovery-file login, and a wallet dashboard after either flow.
- **Account creation:** passkey creation was removed from the frontend; Ed25519 deployment uses Testnet Friendbot and Stellar RPC.
- **Login:** reads the complete recovery-details file locally and confirms the key's public key is registered on-chain. The post-deployment file includes the smart-account address and key; users do not need to type the address. The pre-deployment key display is not a login file.
- **Ed25519 behavior:** generates a Testnet signer in the browser, requires the user to save its recovery key, funds the signer through Friendbot, and deploys directly through Stellar RPC. FamPay does not persist or receive the secret.
- **Relay protections:** passkey submissions are restricted by a server-side Vercel relay to the approved Testnet smart-account deployment.
- **Relay protections:** checks the deployment WASM, shared deployer, WebAuthn verifier, credential-derived address salt, one signer, no constructor policies, one matching authorization entry, Testnet simulation, and a 5 XLM simulated minimum resource-fee limit. OpenZeppelin Channels controls the actual sponsored fee.
- **Needs setup and verification:** test the login flow with the account owner's recovery details. The Vercel relay remains in the repository but is no longer used by the account-creation UI.
- **Not implemented:** transaction controls, transfers, receiving funds, token balances, spending-limit policies, and transaction history.
- **Test:** `npm test`, `npm run lint`, and `npm run build`.

## Phase 1 — scaffold

- **Completed:** React + Vite + TypeScript project, initial static welcome screen, and local development command. Phase 2 later added smart-account creation.
- **At phase 1 completion:** passkey sign-up, smart accounts, testnet contracts, transactions, sponsored fees, spending-limit enforcement, and the wallet dashboard were not implemented.
- **On-chain proof:** none; no contract IDs or transaction hashes exist yet.
- **GitHub:** pushed to the public repository [Emmai-dg1/FamPay-Hackathon-project](https://github.com/Emmai-dg1/FamPay-Hackathon-project).
- **Vercel:** the phase 1 static site was deployed at [fam-pay-hackathon-project.vercel.app](https://fam-pay-hackathon-project.vercel.app/); the current frontend supports Ed25519 account creation and login. The prior passkey relay API remains available but is unused by the frontend.

### Test the current phase locally

1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Run `npm test`, `npm run lint`, and `npm run build`.
4. Run `npm run dev` and open the URL Vite prints. Account creation uses Testnet Friendbot and RPC and requires the user to save its Ed25519 recovery key.
