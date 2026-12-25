import { Address, Asset, Networks } from '@stellar/stellar-sdk'
import { Client as ContractClient } from '@stellar/stellar-sdk/contract'

const TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org'
const STROOPS_PER_XLM = 10_000_000n

export async function fetchTestnetXlmBalance(
  accountAddress: string,
  sourceAddress: string,
): Promise<string> {
  const nativeToken = await ContractClient.from({
    contractId: Asset.native().contractId(Networks.TESTNET),
    networkPassphrase: Networks.TESTNET,
    rpcUrl: TESTNET_RPC_URL,
    publicKey: sourceAddress,
  })
  const transaction = await ContractClient.invoke<bigint>(nativeToken, 'balance', {
    id: Address.fromString(accountAddress),
  })
  return formatXlmBalance(transaction.result)
}

export function formatXlmBalance(stroops: bigint): string {
  if (stroops < 0n) throw new RangeError('XLM balance cannot be negative.')
  const whole = stroops / STROOPS_PER_XLM
  const fraction = (stroops % STROOPS_PER_XLM).toString().padStart(7, '0').replace(/0+$/, '')
  return fraction ? `${whole}.${fraction}` : whole.toString()
}
