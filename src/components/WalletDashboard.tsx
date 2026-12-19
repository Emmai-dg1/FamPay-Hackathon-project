interface ActiveWallet {
  contractId: string
  transactionHash?: string
  action: 'created' | 'signed-in'
  authMethod: 'Ed25519 recovery key'
  signerAddress?: string
  recoverySecret?: string
}

interface WalletDashboardProps {
  wallet: ActiveWallet
  onLogout: () => void
}

export function WalletDashboard({ wallet, onLogout }: WalletDashboardProps) {
  const isNewWallet = wallet.action === 'created'

  return (
    <section className="wallet-dashboard" aria-labelledby="dashboard-title">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Stellar Testnet</p>
          <h1 id="dashboard-title">{isNewWallet ? 'Your FamPay wallet is ready' : 'Welcome back'}</h1>
          <p className="dashboard-intro">
            {isNewWallet
              ? 'Your smart account is deployed and ready for the next step.'
              : 'You are connected to your smart account.'}
          </p>
        </div>
        <span className="network-pill">Testnet</span>
      </header>

      <section className="dashboard-panel" aria-labelledby="account-title">
        <div className="dashboard-panel-heading">
          <h2 id="account-title">Smart account</h2>
          <a
            className="text-link"
            href={`https://stellar.expert/explorer/testnet/contract/${wallet.contractId}`}
            target="_blank"
            rel="noreferrer"
          >
            View on StellarExpert
          </a>
        </div>
        <code className="dashboard-address">{wallet.contractId}</code>
      </section>

      {isNewWallet && wallet.recoverySecret && wallet.signerAddress && (
        <section className="dashboard-recovery" aria-labelledby="recovery-details-title">
          <div>
            <h2 id="recovery-details-title">Save your recovery details</h2>
            <p>
              Keep this file private. It contains the account address and recovery key you need to
              log in again. FamPay does not store or recover the key.
            </p>
          </div>
          <button
            className="button button-primary"
            type="button"
            onClick={() => downloadRecoveryDetails(wallet)}
          >
            Download recovery details
          </button>
        </section>
      )}

      <section className="dashboard-panel dashboard-activity" aria-labelledby="activity-title">
        <div className="dashboard-panel-heading">
          <h2 id="activity-title">Activity</h2>
          <span className="coming-soon">Coming next</span>
        </div>
        <p>Balances, transfers, and spending controls are not available yet.</p>
      </section>

      <footer className="dashboard-footer">
        {wallet.transactionHash ? (
          <a
            className="text-link"
            href={`https://stellar.expert/explorer/testnet/tx/${wallet.transactionHash}`}
            target="_blank"
            rel="noreferrer"
          >
            View creation transaction
          </a>
        ) : (
          <span />
        )}
        <button className="button button-secondary" type="button" onClick={onLogout}>
          Log out
        </button>
      </footer>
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
