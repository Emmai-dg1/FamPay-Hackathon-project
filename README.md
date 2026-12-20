# FamPay

FamPay is a Stellar Testnet prototype for family allowances. The planned product lets a parent fund a smart account and set a daily spending limit for a family member, who authorizes activity with a passkey.

## Who it is for

Families sending money to relatives, including across borders, who want simple wallet access and spending guardrails.

## Current status

**Phase 2 account creation, login, and dashboard.** Account creation uses a Testnet-only Ed25519 recovery key: it generates a key in the browser, asks the user to back it up, funds its Testnet account through Friendbot, and deploys a smart account directly through Stellar RPC. New smart-account addresses are derived deterministically from the recovery key, so key-only login works across devices. Older wallets created with random addresses can still log in using their full recovery-details file. The key is not saved or sent to the server. Passkey account creation is currently removed from the frontend.

Ed25519 account creation and login do not use the relay. The Ed25519 secret is not stored by FamPay; losing it means losing access, and anyone with it can control the Testnet signer. Save the displayed key before deployment. After account creation, download the complete login and recovery file from the wallet dashboard; it contains both the smart-account address and secret key. Use that file for future logins, with no separate address entry. Never use this flow with a valuable or Mainnet key. Transaction controls, transfers, balances, and spending-limit policies are not implemented. This is a Testnet hackathon prototype, not a production wallet.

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

   Open the local URL printed by Vite. The current frontend supports Testnet Ed25519 account creation and login.

### Environment variables

| Variable | Purpose | Secret? |
| --- | --- | --- |
| `CHANNELS_API_KEY` | Server-side OpenZeppelin Channels Testnet key | **Yes** |

The Stellar Testnet RPC, network passphrase, account WASM hash, verifiers, and relay URL are configured in the app. No public `VITE_` variables are required. The Vercel relay and `CHANNELS_API_KEY` configuration remain for the previous passkey deployment path, but the current frontend does not use them. Ed25519 account creation uses Testnet Friendbot and RPC directly; a local Vite server does not run Vercel functions.

For new wallets, login asks only for the recovery key and derives the smart-account address from it. Wallets created before deterministic addresses were introduced must use the complete recovery-details file from the wallet dashboard; it includes the old address and key.

The relay rejects requests whose **simulated minimum resource fee** exceeds 5 XLM. Actual sponsorship and service-side fee limits remain controlled by OpenZeppelin Channels.

## Live link

[FamPay Testnet preview](https://fam-pay-hackathon-project.vercel.app/)

## Source

[Public GitHub repository](https://github.com/Emmai-dg1/FamPay-Hackathon-project)

## On-chain proof

A FamPay smart account was confirmed on Stellar Testnet through the Ed25519 flow:

- Smart account: [CBT5DQOZ4LVQ4WH2CMBJRV3J2XGHSNLSUFM7JT4ZA5TN3QYD337EBPTJ](https://stellar.expert/explorer/testnet/contract/CBT5DQOZ4LVQ4WH2CMBJRV3J2XGHSNLSUFM7JT4ZA5TN3QYD337EBPTJ)
- Creation transaction: [8ed7a267cadff98b96a2412741cfd16094737074b0fc3e64c94166362b8a92f2](https://stellar.expert/explorer/testnet/tx/8ed7a267cadff98b96a2412741cfd16094737074b0fc3e64c94166362b8a92f2)
