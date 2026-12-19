# FamPay run instructions

FamPay is a Stellar Testnet prototype. Account creation supports passkeys through a restricted Vercel API function and OpenZeppelin Channels, plus a Testnet-only Ed25519 recovery-key path using Friendbot and Stellar RPC. Payments and spending-limit enforcement are not implemented.

## Setup and run

Requirements: Node.js 22.18 or newer and npm.

1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Start the demo with `npm run dev`, then open the local URL printed by Vite.

## Environment variables

The Stellar Testnet network configuration is fixed in the app. Never add a private key or service API key to a `VITE_` variable.

Set `CHANNELS_API_KEY` as a server-only environment variable in Vercel for Production and Preview for passkey deployments. Generate it from [OpenZeppelin Channels Testnet](https://channels.openzeppelin.com/testnet/gen). Do not commit the key or share it in chat. Redeploy after adding it. The example relay URL points local Vite to the deployed API route; Vite does not run Vercel functions locally. The Ed25519 path uses a browser-generated Testnet key and Friendbot/RPC directly; never store the secret in app storage or use it on Mainnet.

## Current limitations

No FamPay account has been confirmed on-chain yet. The relay accepts only a single-passkey account deployment on Stellar Testnet, with no constructor policies. Ed25519 sign-in and transactions, payments, balance display, and daily spending limits are not implemented.

## Live link

[FamPay Testnet preview](https://fam-pay-hackathon-project.vercel.app/)
