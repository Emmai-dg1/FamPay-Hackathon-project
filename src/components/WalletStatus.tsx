interface ActiveWallet {
  contractId: string
  transactionHash?: string
  action: 'created' | 'signed-in'
  authMethod: 'Passkey' | 'Ed25519 recovery key'
  signerAddress?: string
  recoverySecret?: string
}

interface WalletStatusProps {
  wallet: ActiveWallet
}

export function WalletStatus({ wallet }: WalletStatusProps) {
  const isNewWallet = wallet.action === 'created'

  return (
    <section className="wallet-status" aria-live="polite">
      <span className="success-mark" aria-hidden="true">✓</span>
      <h2>{isNewWallet ? 'Your wallet is ready' : 'Welcome back'}</h2>
      <p>
        {isNewWallet
          ? `Your ${wallet.authMethod} smart account was created on Stellar Testnet.`
          : `You are signed in with your ${wallet.authMethod}.`}
      </p>
      {wallet.authMethod === 'Ed25519 recovery key' && (
        <div className="recovery-details">
          <p>
            FamPay does not store this key. Ed25519 sign-in and transaction controls are not
            implemented yet; keep your recovery file for future access. Testnet only.
          </p>
          {wallet.recoverySecret && wallet.signerAddress && (
            <button
              className="button button-secondary"
              type="button"
              onClick={() => downloadRecoveryDetails(wallet)}
            >
              Download recovery details
            </button>
          )}
        </div>
      )}
      <dl className="wallet-details">
        <div>
          <dt>Wallet address</dt>
          <dd>{wallet.contractId}</dd>
        </div>
        {wallet.transactionHash && (
          <div>
            <dt>Creation transaction</dt>
            <dd>
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${wallet.transactionHash}`}
                target="_blank"
                rel="noreferrer"
              >
                View on Stellar Expert
              </a>
            </dd>
          </div>
        )}
      </dl>
      <p className="next-step-note">Your wallet dashboard is the next screen to build.</p>
    </section>
  )
}

function downloadRecoveryDetails(wallet: ActiveWallet) {
  if (!wallet.recoverySecret || !wallet.signerAddress) return

  const content = [
    'FamPay Stellar Testnet Ed25519 recovery details',
    '',
    'Keep this file private. Anyone with the secret key can control the associated account.',
    'This is a Testnet-only key. Do not use it on Mainnet.',
    '',
    `Smart account: ${wallet.contractId}`,
    `Signer address: ${wallet.signerAddress}`,
    `Secret key: ${wallet.recoverySecret}`,
    ...(wallet.transactionHash ? [`Creation transaction: ${wallet.transactionHash}`] : []),
    '',
  ].join('\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'fampay-testnet-recovery-details.txt'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
