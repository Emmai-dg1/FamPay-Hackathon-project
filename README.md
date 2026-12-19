# FamPay

FamPay is a hackathon project exploring a family allowance wallet on Stellar. A parent will be able to fund a smart account and set a daily spending limit for a family member, who can use a passkey to authorize payments.

## Who it is for

Families who want to send and manage money for relatives, including across borders.

## Current status

**Phase 1 scaffold only.** This version is a static welcome screen. Passkeys, smart accounts, spending policies, payments, and sponsored transactions are not connected or implemented yet. It does not hold or move funds.

## How to run

Requirements: Node.js 22.12 or newer and npm.

1. Copy `.env.example` to `.env`.
2. Install dependencies with `npm install`.
3. Start the demo with this one command:

   ```sh
   npm run dev
   ```

   Open the local URL printed by Vite.

### Environment variables

| Variable | Purpose | Secret? |
| --- | --- | --- |
| `VITE_APP_NAME` | Label shown in the page header | No |

`VITE_` variables are included in browser code. Never put API keys, relayer keys, or private keys in them. There are no server-side environment variables in this phase.

For the current Vercel deployment, add **no environment variables**. The app uses `FamPay` as its default label. `VITE_APP_NAME=FamPay` is optional if you want to override that label.

## Live link

[FamPay phase 1 preview](https://fam-pay-hackathon-project.vercel.app/)

## Source

[Public GitHub repository](https://github.com/Emmai-dg1/FamPay-Hackathon-project)

## On-chain proof

No contracts have been deployed and no transactions have been submitted. There are no contract IDs or transaction hashes to report yet.
