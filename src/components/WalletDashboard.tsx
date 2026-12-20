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
  const accountUrl = `https://stellar.expert/explorer/testnet/contract/${wallet.contractId}`

  return (
    <div className="bank-app">
      <aside className="bank-sidebar">
        <a className="bank-brand" href="#overview" aria-label="FamPay overview">
          <span className="brand-mark" aria-hidden="true">f</span>
          <span>FamPay</span>
        </a>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <a className="sidebar-link active" href="#overview" aria-current="page">
            <span className="sidebar-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
              </svg>
            </span>
            Overview
          </a>
          <a className="sidebar-link" href="#account">
            <span className="sidebar-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3 9h18m-5 5h.01" />
              </svg>
            </span>
            My account
          </a>
          <a className="sidebar-link" href="#activity">
            <span className="sidebar-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19V5m6 14v-8m6 8V8m6 11V3" />
              </svg>
            </span>
            Activity
          </a>
          <button className="sidebar-link unavailable-link" type="button" disabled>
            <span className="sidebar-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            Payments
            <span className="sidebar-soon">Soon</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-profile">
            <span className="profile-avatar" aria-hidden="true">F</span>
            <span>
              <strong>FamPay account</strong>
              <small>Ed25519 smart wallet</small>
            </span>
          </div>
          <button className="sidebar-logout" type="button" onClick={onLogout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="bank-main" id="overview">
        <header className="bank-topbar">
          <div>
            <p className="bank-kicker">Overview</p>
            <h1 id="dashboard-title">{isNewWallet ? 'Your wallet is ready' : 'Welcome back'}</h1>
            <p className="bank-subtitle">
              {isNewWallet
                ? 'Your FamPay smart account has been created.'
                : 'You are connected to your FamPay smart account.'}
            </p>
          </div>
          <div className="bank-topbar-actions">
            <span className="network-pill">
              <span className="network-dot" aria-hidden="true" />
              Stellar Testnet
            </span>
            <span className="profile-avatar topbar-avatar" aria-hidden="true">
              F
            </span>
          </div>
        </header>

        <div className="bank-content">
          <section className="balance-card" aria-labelledby="balance-title">
            <div className="balance-card-top">
              <span className="balance-card-label">FamPay account</span>
              <span className="balance-card-network">TESTNET</span>
            </div>
            <div className="balance-card-main">
              <p id="balance-title">Wallet balance</p>
              <h2>Not available yet</h2>
              <span>Balance display is coming soon.</span>
            </div>
            <div className="balance-card-account">
              <span>SMART ACCOUNT</span>
              <code>{wallet.contractId}</code>
            </div>
            <span className="balance-card-orbit orbit-one" aria-hidden="true" />
            <span className="balance-card-orbit orbit-two" aria-hidden="true" />
          </section>

          <section className="bank-panel quick-panel" aria-labelledby="quick-actions-title">
            <div className="bank-panel-heading">
              <div>
                <p className="bank-kicker">Your wallet</p>
                <h2 id="quick-actions-title">Quick actions</h2>
              </div>
            </div>
            <div className="quick-actions">
              <button className="quick-action" type="button" disabled>
                <span className="quick-action-icon" aria-hidden="true">↑</span>
                <strong>Send</strong>
                <small>Coming soon</small>
              </button>
              <button className="quick-action" type="button" disabled>
                <span className="quick-action-icon" aria-hidden="true">↓</span>
                <strong>Receive</strong>
                <small>Coming soon</small>
              </button>
              <a className="quick-action" href={accountUrl} target="_blank" rel="noreferrer">
                <span className="quick-action-icon" aria-hidden="true">↗</span>
                <strong>Explore</strong>
                <small>View on Stellar</small>
              </a>
            </div>
          </section>

          <section className="bank-panel account-panel" id="account" aria-labelledby="account-title">
            <div className="bank-panel-heading">
              <div>
                <p className="bank-kicker">Account information</p>
                <h2 id="account-title">My account</h2>
              </div>
              <span className="account-status">Active</span>
            </div>
            <dl className="account-facts">
              <div>
                <dt>Network</dt>
                <dd>Stellar Testnet</dd>
              </div>
              <div>
                <dt>Sign-in method</dt>
                <dd>{wallet.authMethod}</dd>
              </div>
              <div className="account-address-row">
                <dt>Smart account address</dt>
                <dd><code>{wallet.contractId}</code></dd>
              </div>
            </dl>
            <a className="account-explorer-link" href={accountUrl} target="_blank" rel="noreferrer">
              View account on StellarExpert <span aria-hidden="true">↗</span>
            </a>
          </section>

          <section className="bank-panel activity-panel" id="activity" aria-labelledby="activity-title">
            <div className="bank-panel-heading">
              <div>
                <p className="bank-kicker">Your wallet</p>
                <h2 id="activity-title">Recent activity</h2>
              </div>
              <span className="activity-soon">Coming next</span>
            </div>
            {wallet.transactionHash ? (
              <div className="activity-row">
                <span className="activity-mark" aria-hidden="true">✓</span>
                <div>
                  <strong>Smart account created</strong>
                  <span>Account deployed on Stellar Testnet</span>
                </div>
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${wallet.transactionHash}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View
                </a>
              </div>
            ) : (
              <p className="activity-empty">
                Payment activity will appear here when transfers are available.
              </p>
            )}
          </section>

          {isNewWallet && wallet.recoverySecret && wallet.signerAddress && (
            <section className="recovery-banner" aria-labelledby="recovery-details-title">
              <div className="recovery-banner-icon" aria-hidden="true">!</div>
              <div>
                <h2 id="recovery-details-title">Back up your recovery details</h2>
                <p>
                  The file contains your account address and recovery key for future logins. FamPay
                  cannot restore this key if it is lost.
                </p>
              </div>
              <button
                className="recovery-download"
                type="button"
                onClick={() => downloadRecoveryDetails(wallet)}
              >
                Download recovery details
              </button>
            </section>
          )}
        </div>

        <footer className="bank-footer">
          <span>FamPay Testnet demo · no real money</span>
          {wallet.transactionHash && (
            <a
              href={`https://stellar.expert/explorer/testnet/tx/${wallet.transactionHash}`}
              target="_blank"
              rel="noreferrer"
            >
              View creation transaction
            </a>
          )}
        </footer>
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        <a href="#overview" aria-current="page">
          <span aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
            </svg>
          </span>
          Home
        </a>
        <a href="#account">
          <span aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 9h18m-5 5h.01" />
            </svg>
          </span>
          Account
        </a>
        <a href="#activity">
          <span aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19V5m6 14v-8m6 8V8m6 11V3" />
            </svg>
          </span>
          Activity
        </a>
      </nav>
    </div>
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
