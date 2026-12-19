import { Keypair, Networks } from '@stellar/stellar-sdk'
import { Server } from '@stellar/stellar-sdk/rpc'
import { Client } from 'smart-account-kit-bindings'
import { createEd25519Signer } from 'smart-account-kit'

const TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org'
const ACCOUNT_WASM_HASH =
  'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1'
const ED25519_VERIFIER_ADDRESS = 'CAAVTMCBXEIBPR64EAASKFXERVPYFZA2JYP5A3BG6PESWEFUJX5IHKN4'

export function generateEd25519RecoveryKey(): string {
  return Keypair.random().secret()
}

export async function createEd25519SmartAccount(secretKey: string): Promise<{
  contractId: string
  signerAddress: string
  transactionHash: string
}> {
  const keypair = Keypair.fromSecret(secretKey)
  const server = new Server(TESTNET_RPC_URL)
  await server.requestAirdrop(keypair.publicKey())

  const salt = crypto.getRandomValues(new Uint8Array(32))
  const deployment = await Client.deploy(
    {
      signers: [
        createEd25519Signer(ED25519_VERIFIER_ADDRESS, keypair.rawPublicKey()),
      ],
      policies: new Map(),
    },
    {
      address: keypair.publicKey(),
      format: 'hex',
      networkPassphrase: Networks.TESTNET,
      publicKey: keypair.publicKey(),
      rpcUrl: TESTNET_RPC_URL,
      salt,
      signTransaction: keypair,
      timeoutInSeconds: 120,
      wasmHash: ACCOUNT_WASM_HASH,
    },
  )

  const contractId = deployment.result.options.contractId
  const sent = await deployment.signAndSend()
  const transactionHash = sent.sendTransactionResponse?.hash

  if (sent.getTransactionResponse?.status !== 'SUCCESS' || !transactionHash) {
    throw new Error('The Testnet account deployment was not confirmed.')
  }

  return {
    contractId,
    signerAddress: keypair.publicKey(),
    transactionHash,
  }
}
