# FamPay

FamPay is a Stellar Testnet prototype for family allowances. The planned product lets a parent fund a smart account and set a daily spending limit for a family member, who authorizes activity with a passkey.

## Who it is for

Families sending money to relatives, including across borders, who want simple wallet access and spending guardrails.

## Current status

**Phase 2 account creation, login, and dashboard.** A welcome page offers clear account-creation and login entry points. Account creation uses a Testnet-only Ed25519 recovery key: it generates a key in the browser, asks the user to back it up, funds its Testnet account through Friendbot, and deploys a smart account directly through Stellar RPC. New smart-account addresses are derived deterministically from the recovery key, so key-only login works across devices. Older wallets created with random addresses can still log in using their full recovery-details file. The key is not saved or sent to the server. Passkey account creation is currently removed from the frontend.

The dashboard shows the live Testnet XLM balance and includes profile setup, in-app family requests, and light/dark/system themes. Send and Request shortcuts explain that transfers are not yet available. Profile and family data require the Vercel/Neon configuration described below. BVN collection is deferred until a secure verification provider is selected.

Ed25519 account creation and login do not use the relay. The Ed25519 secret is not stored by FamPay; losing it means losing access, and anyone with it can control the Testnet signer. Save the displayed key before deployment. After account creation, download the complete login and recovery file from the wallet dashboard; it contains both the smart-account address and secret key. Use that file for future logins, with no separate address entry. Never use this flow with a valuable or Mainnet key. The dashboard reads the wallet's live native XLM balance from Stellar Testnet. Transfers, payment methods, and spending-limit policies are not implemented. This is a Testnet hackathon prototype, not a production wallet.

## How to run

Requirements: Node.js 22.18 or newer and npm.

1. Copy `.env.example` to `.env`.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Start the frontend:

   ```sh
   npm run dev
   ```

   Open the local URL printed by Vite.    The frontend supports Testnet Ed25519 account creation and login. The balance is read directly from Stellar Testnet. Profile storage and family requests require the Vercel API and Neon setup below; Vite alone does not run Vercel functions.

### Environment variables

| Variable | Purpose | Secret? |
| --- | --- | --- |
| `CHANNELS_API_KEY` | Server-side OpenZeppelin Channels Testnet key | **Yes** |
| `DATABASE_URL` | Neon Postgres connection string used by the profile API | **Yes** |
| `SESSION_SECRET` | HMAC key for signed, HttpOnly profile sessions (at least 32 characters) | **Yes** |
| `PROFILE_ENCRYPTION_KEY` | 32-byte hex key for encrypting saved phone and email values (64 hex characters) | **Yes** |

#### Profile and family setup

1. Create a Neon Postgres database.
2. Run [`db/schema.sql`](./db/schema.sql) in the Neon SQL Editor to create the profile, challenge, and family-request tables.
3. In the Vercel project settings, add `DATABASE_URL`, `SESSION_SECRET`, and `PROFILE_ENCRYPTION_KEY` for Production and Preview. Generate a random session secret and encryption key, for example:

   ```sh
   node -p "require('node:crypto').randomBytes(32).toString('base64url')"
   node -p "require('node:crypto').randomBytes(32).toString('hex')"
   ```

   Use the first value for `SESSION_SECRET` and the second for `PROFILE_ENCRYPTION_KEY`. Keep both server-side; never add a `VITE_` prefix, commit them, or paste them into chat. Changing the encryption key later will make previously saved phone and email values unreadable.

4. Redeploy the Vercel project after adding the variables. For local API development, use the Vercel CLI (`vercel dev`) with the same server-only variables; `npm run dev` starts Vite only and does not serve `/api/profile`.

The profile API authenticates with a one-time challenge signed locally by the wallet's Ed25519 key. The secret key is not sent to or stored by the API. Phone and email are encrypted before being stored. BVN collection is intentionally unavailable until a trusted verification provider is chosen. Family search only finds existing FamPay profiles; a request appears in the recipient's in-app family requests and requires their acceptance.

The Stellar Testnet RPC, network passphrase, account WASM hash, verifiers, and relay URL are configured in the app. No public `VITE_` variables are required. The Vercel relay and `CHANNELS_API_KEY` configuration remain for the previous passkey deployment path, but the current frontend does not use them. Ed25519 account creation uses Testnet Friendbot and RPC directly.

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
