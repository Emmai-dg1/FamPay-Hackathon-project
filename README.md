# FamPay

FamPay is a Stellar Testnet prototype for family allowances. The planned product lets a parent fund a smart account and set a daily spending limit for a family member, who authorizes activity with a passkey.

## Who it is for

Families sending money to relatives, including across borders, who want simple wallet access and spending guardrails.

## Current status

**Phase 2 login and sign-up screen.** The centered screen offers passkey wallet creation and sign-in through the OpenZeppelin Smart Account Kit. A narrowly scoped Vercel function validates and simulates only the approved wallet deployment, then submits it through OpenZeppelin Channels with a server-side API key.

The Testnet relay must be configured before account creation works. The Parent/Family member choice is stored only as a local profile label; it does not set on-chain permissions. No account has yet been confirmed by the project maintainers, so the on-chain proof section is empty. Sending funds, receiving stablecoins, and daily spending-limit policies are not implemented. This is a testnet hackathon prototype, not a production wallet.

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

The Stellar Testnet RPC, network passphrase, account WASM hash, verifier, and relay URL are configured in the app. No public `VITE_` variables are required. For Vercel, add `CHANNELS_API_KEY` in **Project Settings → Environment Variables** for **Production** and **Preview**, then redeploy. Generate the Testnet key at [OpenZeppelin Channels Testnet](https://channels.openzeppelin.com/testnet/gen). Keep it out of source control and chat; do not rename it to a `VITE_` variable. No other Vercel environment variables are required.

For local development, the app points to the deployed Vercel function. A local Vite server does not run the Vercel API function itself.

The relay rejects requests whose **simulated minimum resource fee** exceeds 5 XLM. Actual sponsorship and service-side fee limits remain controlled by OpenZeppelin Channels.

## Live link

[FamPay Testnet preview](https://fam-pay-hackathon-project.vercel.app/)

## Source

[Public GitHub repository](https://github.com/Emmai-dg1/FamPay-Hackathon-project)

## On-chain proof

No FamPay smart account has been confirmed on Testnet yet. Contract IDs and transaction hashes will be added here after a successful passkey deployment is verified.
