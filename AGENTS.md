# FamPay run instructions

FamPay is a Stellar Testnet prototype. Phase 2 implements passkey smart-account creation through a restricted Vercel API function and OpenZeppelin Channels. Payments and spending-limit enforcement are not implemented.

## Setup and run

Requirements: Node.js 22.18 or newer and npm.

1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Start the demo with `npm run dev`, then open the local URL printed by Vite.

## Environment variables

The Stellar Testnet network configuration is fixed in the app. Never add a private key or service API key to a `VITE_` variable.

Set `CHANNELS_API_KEY` as a server-only environment variable in Vercel for Production and Preview. Generate it from [OpenZeppelin Channels Testnet](https://channels.openzeppelin.com/testnet/gen). Do not commit the key or share it in chat. Redeploy after adding it. The example relay URL points local Vite to the deployed API route; Vite does not run Vercel functions locally.

## Current limitations

No FamPay account has been confirmed on-chain yet. The relay accepts only a single-passkey account deployment on Stellar Testnet, with no constructor policies. Payments, balance display, and daily spending limits are not implemented.

## Live link

[FamPay Testnet preview](https://fam-pay-hackathon-project.vercel.app/)
