# FamPay

FamPay is a Stellar Testnet family-wallet application. It provides Ed25519 smart-account access, live XLM balances, profile and family-link management, and Testnet XLM transfers.

## Who it is for

Families exploring simple wallet access for relatives, including across borders. This Testnet application does not enforce spending limits.

## Current status

**Phase 2 account creation, login, and dashboard.** A welcome page offers clear account-creation and login entry points. Account creation uses a Testnet-only Ed25519 recovery key: it generates a key in the browser, asks the user to back it up, funds its Testnet account through Friendbot, and deploys a smart account directly through Stellar RPC. New smart-account addresses are derived deterministically from the recovery key, so key-only login works across devices. Older wallets created with random addresses can still log in using their full recovery-details file. The key is not saved or sent to the server. Passkey account creation is currently removed from the frontend.

The dashboard shows the live Testnet XLM balance, with separate send and receive screens, profile setup, in-app family requests, and light/dark/system themes. Sending lets you choose a recipient's Stellar public key (`G...`) or FamPay smart-account address (`C...`). The Receive screen shows both your public addresses and explains that XLM sent to the classic `G...` account is separate from the smart-account balance shown in FamPay. The welcome page explains the wallet and its Testnet-only workflow. New smart accounts receive 100 Testnet XLM from their Friendbot-funded signer after deployment; the dashboard reports funding separately if the transfer is not confirmed. Transfers use the wallet's funded signer as the transaction source and fee payer rather than the SDK's shared public deployer. Testnet XLM has no real-world value. Profile and family data require the Vercel/Neon configuration described below. BVN collection is deferred until a secure verification provider is selected.

Ed25519 account creation and login do not use the relay. The recovery secret (the `S...` key, not the `G...` signer or `C...` smart-account address) is created in the browser and is never sent to or stored by FamPay. Losing it means losing access, and anyone with it can control the Testnet signer. Save it before deployment. The downloaded recovery file contains the secret key and smart-account address and can be used for later logins. Never use this flow with a valuable or Mainnet key.

The profile API checks a one-time Ed25519 signature against the on-chain smart-account signer, then issues a 12-hour HttpOnly, Secure-on-HTTPS, SameSite=Strict session. Display names are stored for profile and family lookup; phone and email are AES-GCM encrypted before storage. `SESSION_SECRET`, `PROFILE_ENCRYPTION_KEY`, and `DATABASE_URL` are server-only Vercel configuration, not browser variables. FamPay never stores the wallet recovery secret. Daily spending-limit policies are not implemented; this application is Testnet-only and must not be used with Mainnet secrets or assets.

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
| `DEPLOYER_SECRET` | Dedicated Stellar Testnet fee payer used only by `/api/transfer` | **Yes** |
| `DATABASE_URL` | Neon Postgres connection string used by the API | **Yes** |
| `SESSION_SECRET` | HMAC key for signed, HttpOnly profile sessions (at least 32 characters) | **Yes** |
| `PROFILE_ENCRYPTION_KEY` | 32-byte hex key for encrypting saved phone and email values (64 hex characters) | **Yes** |

#### Testnet transfer fee payer

The `/api/transfer` function reads `DEPLOYER_SECRET` server-side and uses that dedicated Stellar Testnet account to pay transaction fees. Generate a separate keypair locally:

```sh
node -e "import('@stellar/stellar-sdk').then(({Keypair})=>{const key=Keypair.random();console.log('Secret key:',key.secret());console.log('Public address:',key.publicKey())})"
```

Fund its `G...` public address with Testnet XLM, then add its `S...` secret as a server-only Vercel environment variable for **Production** and **Preview**. Do not reuse a user's recovery key, add a `VITE_` prefix, commit the secret, or paste it into chat. Redeploy after changing it. The browser submits only the user's signed transfer authorization to the API; the deployer secret never enters frontend code.

The Vite development frontend sends transfer requests to the deployed Testnet API, since `npm run dev` does not run Vercel functions. Ensure `DEPLOYER_SECRET` is configured on that deployment before testing local transfers.

#### Neon database setup

1. In the Vercel dashboard, open **Marketplace → Storage**, choose **Neon**, and click **Install**.
2. Select a pricing plan, configure the database name and region, then choose the FamPay project to connect. Select **Production** and **Preview** for the connection and click **Connect** (or **Install**) to finish.
3. Open **FamPay Project → Settings → Environment Variables** and confirm the integration added `DATABASE_URL` for Production and Preview. Vercel injects this server-only value; do not add a `VITE_` prefix or paste it into source code. If it is missing, click **Add New**, enter `DATABASE_URL` and the Neon connection string, check **Production** and **Preview**, then click **Save**.
4. For local migration runs, run `vercel env pull .env.local` from the linked project root, then run:

   ```sh
   npm run db:migrate
   ```

   The script applies the existing [`db/schema.sql`](./db/schema.sql) and then [`db/migrations/20261223_profiles_family_links.sql`](./db/migrations/20261223_profiles_family_links.sql). Locally, it reads `.env.local` or `.env`; do not commit either file.

5. If you use the existing `/api/profile` feature, generate `SESSION_SECRET` and `PROFILE_ENCRYPTION_KEY` locally. In **Project → Settings → Environment Variables**, click **Add New** for each variable, enter its name and value, select **Production** and **Preview**, and click **Save**. Keep the values private:

   ```sh
   node -p "require('node:crypto').randomBytes(32).toString('base64url')"
   node -p "require('node:crypto').randomBytes(32).toString('hex')"
   ```

   Use the first value for `SESSION_SECRET` and the second for `PROFILE_ENCRYPTION_KEY`. Redeploy after adding or changing variables. For local API development, run `vercel dev`; `npm run dev` starts Vite only and does not serve Vercel functions.

   If the app displays a missing secure session key message, `SESSION_SECRET` is not available to the deployed function. Add the generated value as a server-only Vercel environment variable for both Production and Preview, then redeploy. Never put it in a `VITE_` variable or commit it.

The existing `/api/profile` feature authenticates with a one-time challenge signed locally by the wallet's Ed25519 key. The secret key is not sent to or stored by the API. Phone and email are encrypted before being stored. BVN collection is intentionally unavailable until a trusted verification provider is chosen.

#### Signed profile and family-link API

Every write and private link-list read uses these headers:

| Header | Value |
| --- | --- |
| `x-fampay-public-key` | Stellar Ed25519 public key (`G...`) |
| `x-fampay-timestamp` | Unix timestamp in milliseconds |
| `x-fampay-signature` | Base64url Ed25519 signature |

Sign the UTF-8 bytes of `METHOD + path + timestamp + SHA-256(body)`, separated by single spaces. The path includes the query string if present; the body hash is lowercase hexadecimal (an empty body hashes as SHA-256 of zero bytes). Requests more than two minutes from server time are rejected, and an accepted signature cannot be reused.

| Endpoint | Authentication | Purpose |
| --- | --- | --- |
| `POST /api/profiles` | Signed | Create `{ "handle", "display_name", "public_key" }`; `public_key` must match the signing key. |
| `GET /api/profiles?handle=:handle` | Public | Look up a profile; returns only handle, display name, and public key. |
| `POST /api/links` | Signed | Send `{ "handle", "requester_label" }` to a profile handle. |
| `GET /api/links` | Signed | List requests and links involving the signing key. |
| `POST /api/links/respond` | Signed by addressee | Accept/decline `{ "request_id", "status", "addressee_label" }`. |

Profile handles are stored lowercase and constrained to 3–20 `a-z`, `0-9`, or underscore characters. Family links can only be answered by their addressee. Request signatures and public keys are the only authentication data stored; secret keys are never sent to or stored by the API.

To run the end-to-end Testnet API smoke test, start Vercel's local function server with `vercel dev`, then in another terminal run `npm run test:backend-smoke`. It creates two test profiles, sends a request, accepts it, and checks the resulting link. Set `FAMPAY_API_BASE_URL` to use a different API base URL; test profiles and the accepted link remain in that database.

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
