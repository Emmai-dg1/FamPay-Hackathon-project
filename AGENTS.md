# FamPay run instructions

FamPay is currently a static phase 1 welcome screen. Wallet, passkey, policy, payment, and relayer functionality are not implemented.

## Setup and run

Requirements: Node.js 22.12 or newer and npm.

1. Copy `.env.example` to `.env`.
2. Run `npm install`.
3. Start the demo with `npm run dev`, then open the local URL printed by Vite.

`VITE_APP_NAME` is the only setting in `.env.example`. It is public browser configuration, not a secret. Do not put private keys or service API keys in frontend environment variables.
