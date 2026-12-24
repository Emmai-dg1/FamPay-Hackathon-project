import { Address, Asset, Keypair, Networks, StrKey, hash, xdr } from '@stellar/stellar-sdk'
import { Server } from '@stellar/stellar-sdk/rpc'
import { Client } from 'smart-account-kit-bindings'
import type { Signer } from 'smart-account-kit-bindings'
import { SmartAccountKit, createEd25519Signer } from 'smart-account-kit'

const TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org'
const ACCOUNT_WASM_HASH =
  'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1'
const ED25519_VERIFIER_ADDRESS = 'CAAVTMCBXEIBPR64EAASKFXERVPYFZA2JYP5A3BG6PESWEFUJX5IHKN4'
const WEBAUTHN_VERIFIER_ADDRESS = 'CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F'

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

  const salt = keypair.rawPublicKey()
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

export async function connectEd25519SmartAccount(
  secretKey: string,
  contractId?: string,
): Promise<{ contractId: string; signerAddress: string }> {
  const keypair = parseRecoveryKey(secretKey)
  let normalizedContractId: string
  if (contractId === undefined) {
    normalizedContractId = deriveSmartAccountAddress(keypair.publicKey(), keypair.rawPublicKey())
  } else {
    normalizedContractId = contractId.trim()
    if (!StrKey.isValidContract(normalizedContractId)) {
      throw new Error('The recovery file does not contain a valid smart-account address.')
    }
  }

  const client = new Client({
    contractId: normalizedContractId,
    networkPassphrase: Networks.TESTNET,
    rpcUrl: TESTNET_RPC_URL,
  })
  const { result: ruleCount } = await client.get_context_rules_count()

  if (!Number.isSafeInteger(ruleCount) || ruleCount < 1 || ruleCount > 100) {
    throw new Error('No usable signer rules were found for this smart account.')
  }

  for (let contextRuleId = 0; contextRuleId < ruleCount; contextRuleId += 1) {
    const { result: rule } = await client.get_context_rule({
      context_rule_id: contextRuleId,
    })
    if (rule.signers.some((signer) => matchesEd25519Signer(signer, keypair.rawPublicKey()))) {
      return {
        contractId: normalizedContractId,
        signerAddress: keypair.publicKey(),
      }
    }
  }

  throw new Error('This recovery key does not match a signer on that smart account.')
}

export async function sendTestnetXlm(
  secretKey: string,
  contractId: string,
  recipientAddress: string,
  amount: number,
): Promise<{ transactionHash: string }> {
  if (!StrKey.isValidContract(contractId)) {
    throw new Error('The smart-account address is invalid.')
  }
  if (!StrKey.isValidEd25519PublicKey(recipientAddress)) {
    throw new Error('Enter a valid Stellar public key beginning with G.')
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Enter an amount greater than zero.')
  }

  const keypair = parseRecoveryKey(secretKey)
  const kit = new SmartAccountKit({
    rpcUrl: TESTNET_RPC_URL,
    networkPassphrase: Networks.TESTNET,
    accountWasmHash: ACCOUNT_WASM_HASH,
    webauthnVerifierAddress: WEBAUTHN_VERIFIER_ADDRESS,
    ed25519VerifierAddress: ED25519_VERIFIER_ADDRESS,
  })

  Object.defineProperties(kit, {
    _contractId: {
      configurable: true,
      writable: true,
      value: contractId,
    },
    _credentialId: {
      configurable: true,
      writable: true,
      value: keypair.publicKey(),
    },
  })
  kit.externalSigners.addEd25519FromSecret(secretKey)
  const signers = await kit.multiSigners.getAvailableSigners()
  const selectedSigners = kit.multiSigners.buildSelectedSigners(
    signers,
    kit.credentialId,
  )
  const result = await kit.multiSigners.transfer(
    Asset.native().contractId(Networks.TESTNET),
    recipientAddress,
    amount,
    selectedSigners,
  )

  if (!result.success) {
    throw new Error(result.error.message)
  }
  return { transactionHash: result.hash }
}

export function deriveEd25519SmartAccountAddress(secretKey: string): string {
  const keypair = parseRecoveryKey(secretKey)
  return deriveSmartAccountAddress(keypair.publicKey(), keypair.rawPublicKey())
}

function deriveSmartAccountAddress(signerAddress: string, salt: Uint8Array): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(new TextEncoder().encode(Networks.TESTNET)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({
          address: Address.fromString(signerAddress).toScAddress(),
          salt,
        }),
      ),
    }),
  )
  return StrKey.encodeContract(hash(preimage.toXdr()))
}

function parseRecoveryKey(secretKey: string): Keypair {
  try {
    return Keypair.fromSecret(secretKey.trim())
  } catch {
    throw new Error('The recovery key is invalid. Check your Testnet recovery key.')
  }
}

export function matchesEd25519Signer(signer: Signer, publicKey: Uint8Array): boolean {
  if (signer.tag !== 'External') return false

  const [verifierAddress, signerPublicKey] = signer.values
  return (
    verifierAddress === ED25519_VERIFIER_ADDRESS &&
    signerPublicKey.length === publicKey.length &&
    signerPublicKey.every((byte, index) => byte === publicKey[index])
  )
}

export function formatEd25519RecoveryDetails(details: {
  contractId: string
  signerAddress: string
  secretKey: string
  transactionHash?: string
}): string {
  return [
    'FamPay Stellar Testnet Ed25519 login and recovery details',
    '',
    'Keep this file private. Anyone with the secret key can control the associated account.',
    'This is a Testnet-only key. Do not use it on Mainnet.',
    '',
    `Smart account: ${details.contractId}`,
    `Signer address: ${details.signerAddress}`,
    `Secret key: ${details.secretKey}`,
    ...(details.transactionHash ? [`Creation transaction: ${details.transactionHash}`] : []),
    '',
  ].join('\n')
}

export function parseEd25519RecoveryDetails(
  contents: string,
): { contractId: string; secretKey: string; transactionHash?: string } | null {
  const contractId = contents.match(/^Smart account:\s*(\S+)\s*$/m)?.[1]
  const secretKey = contents.match(/^Secret key:\s*(\S+)\s*$/m)?.[1]
  const transactionHash = contents.match(/^Creation transaction:\s*(\S+)\s*$/m)?.[1]
  return contractId && secretKey
    ? { contractId, secretKey, ...(transactionHash ? { transactionHash } : {}) }
    : null
}
