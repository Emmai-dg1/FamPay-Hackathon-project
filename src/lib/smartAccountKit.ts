import { Networks } from '@stellar/stellar-sdk'
import { IndexedDBStorage, SmartAccountKit } from 'smart-account-kit'

const TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org'
const ACCOUNT_WASM_HASH =
  'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1'
const WEBAUTHN_VERIFIER_ADDRESS = 'CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F'
const DEVELOPMENT_RELAY_URL = 'https://fam-pay-hackathon-project.vercel.app/api/relay'
const DEFAULT_RELAY_URL = import.meta.env.DEV ? DEVELOPMENT_RELAY_URL : '/api/relay'

export function createSmartAccountKit() {
  return new SmartAccountKit({
    rpcUrl: TESTNET_RPC_URL,
    networkPassphrase: Networks.TESTNET,
    accountWasmHash: ACCOUNT_WASM_HASH,
    webauthnVerifierAddress: WEBAUTHN_VERIFIER_ADDRESS,
    relayerUrl: DEFAULT_RELAY_URL,
    rpName: 'FamPay',
    storage: new IndexedDBStorage(),
  })
}
