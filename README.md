# FamPay

FamPay is a Stellar Testnet prototype for family allowances. The planned product lets a parent fund a smart account and set a daily spending limit for a family member, who authorizes activity with a passkey.

## Who it is for

Families sending money to relatives, including across borders, who want simple wallet access and spending guardrails.

## Current status

**Phase 2 account creation and sign-in screen.** Passkey accounts use the OpenZeppelin Smart Account Kit and a narrowly scoped Vercel relay. There is also a Testnet-only Ed25519 creation option: it generates a Stellar recovery key in the browser, asks the user to back it up, funds its Testnet account through Friendbot, and deploys a smart account directly through Stellar RPC.

Passkey account creation requires the Testnet relay to be configured. Ed25519 account creation does not use the relay. The Ed25519 secret is not stored by FamPay; losing it means losing access, and anyone with it can control the Testnet signer. Save the recovery details securely, and never use this flow with a valuable or Mainnet key. Ed25519 sign-in and transaction controls, transfers, balances, and spending-limit policies are not implemented. This is a Testnet hackathon prototype, not a production wallet.

## How to run

Requirements: Node.js 22.18 or newer and npm.

1. Copy `.env.example` to `.env`.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Start the demo with this one command:

   ```sh
   npm run dev
   ```

   Open the local URL printed by Vite. Passkeys are tied to the current origin; use the live link below for a passkey you want to keep on the deployed site.

### Environment variables

| Variable | Purpose | Secret? |
| --- | --- | --- |
| `CHANNELS_API_KEY` | Server-side OpenZeppelin Channels Testnet key | **Yes** |

The Stellar Testnet RPC, network passphrase, account WASM hash, verifiers, and relay URL are configured in the app. No public `VITE_` variables are required. For passkey deployments on Vercel, add `CHANNELS_API_KEY` in **Project Settings → Environment Variables** for **Production** and **Preview**, then redeploy. Generate the Testnet key at [OpenZeppelin Channels Testnet](https://channels.openzeppelin.com/testnet/gen). Keep it out of source control and chat; do not rename it to a `VITE_` variable. Ed25519 account creation uses Testnet Friendbot and RPC directly; a local Vite server does not run the Vercel relay function.

For local development, the passkey flow points to the deployed Vercel function. A local Vite server does not run the Vercel API function itself.

The relay rejects requests whose **simulated minimum resource fee** exceeds 5 XLM. Actual sponsorship and service-side fee limits remain controlled by OpenZeppelin Channels.

## Live link

[FamPay Testnet preview](https://fam-pay-hackathon-project.vercel.app/)

## Source

[Public GitHub repository](https://github.com/Emmai-dg1/FamPay-Hackathon-project)

## On-chain proof

No FamPay smart account has been confirmed on Testnet yet. Contract IDs and transaction hashes will be added here after a successful passkey deployment is verified.
