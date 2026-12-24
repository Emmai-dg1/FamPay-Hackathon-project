# FamPay run instructions

FamPay is a Stellar Testnet family-wallet application. Account creation uses a Testnet-only Ed25519 recovery-key path with Friendbot and Stellar RPC. The app includes live balances, profile/family features, and Testnet XLM transfers; daily spending-limit enforcement is still being implemented.

## Setup and run

Requirements: Node.js 22.18 or newer and npm.

1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Start the app with `npm run dev`, then open the local URL printed by Vite.

## Environment variables

The Stellar Testnet network configuration is fixed in the app. Never add a private key or service API key to a `VITE_` variable.

Set `CHANNELS_API_KEY` as a server-only environment variable in Vercel for Production and Preview for passkey deployments. Generate it from [OpenZeppelin Channels Testnet](https://channels.openzeppelin.com/testnet/gen). Do not commit the key or share it in chat. Redeploy after adding it. The example relay URL points local Vite to the deployed API route; Vite does not run Vercel functions locally. The Ed25519 path uses a browser-generated Testnet key and Friendbot/RPC directly, then funds new smart accounts with 100 Testnet XLM from the signer. Never store the secret in app storage or use it on Mainnet.

## Current limitations

Daily spending-limit policies are not implemented yet. Never enable or test this Ed25519 recovery-key flow on Mainnet. The app must remain Testnet-only until production signing, custody, compliance, and independent security review are complete.

## Live link

[FamPay Testnet preview](https://fam-pay-hackathon-project.vercel.app/)
