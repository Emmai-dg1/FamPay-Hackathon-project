import { formatEd25519RecoveryDetails } from '../lib/ed25519Account'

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
      <main className="bank-main" id="overview">
        <header className="bank-topbar">
          <a className="bank-brand" href="#overview" aria-label="FamPay home">
            <span className="brand-mark" aria-hidden="true">f</span>
            <span>FamPay</span>
          </a>
          <nav className="app-nav" aria-label="Main navigation">
            <a href="#overview" aria-current="page">
              <span aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
                </svg>
              </span>
              Home
            </a>
            <a href="#circle">
              <span aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 11v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              Circle
            </a>
            <a href="#activity">
              <span aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19V5m6 14v-8m6 8V8m6 11V3" />
                </svg>
              </span>
              Activity
            </a>
            <a href="#account">
              <span aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 21a7 7 0 0 1 14 0" />
                </svg>
              </span>
              Me
            </a>
          </nav>
          <div className="bank-topbar-actions">
            <span className="network-pill">
              <span className="network-dot" aria-hidden="true" />
              Testnet demo
            </span>
            <a className="profile-avatar topbar-avatar" href="#account" aria-label="My account">
              F
            </a>
          </div>
        </header>

        <div className="bank-content">
          <section className="welcome-panel">
            <p className="bank-kicker">Your FamPay home</p>
            <h1 id="dashboard-title">{isNewWallet ? 'Your wallet is ready!' : 'Welcome back!'}</h1>
            <p className="bank-subtitle">
              {isNewWallet
                ? 'Your smart account is set up on Stellar Testnet.'
                : 'Your Stellar Testnet account is connected and ready to explore.'}
            </p>
          </section>

          <section className="balance-card" aria-labelledby="balance-title">
            <div className="balance-card-top">
              <span className="balance-card-label">Your FamPay wallet</span>
              <span className="balance-card-network">TESTNET</span>
            </div>
            <div className="balance-card-main">
              <p id="balance-title">Wallet balance</p>
              <h2>Not available yet</h2>
              <span>Balance display isn't available in this demo.</span>
            </div>
            <div className="balance-card-account">
              <span>STELLAR SMART ACCOUNT</span>
              <code>{wallet.contractId}</code>
            </div>
            <span className="balance-card-orbit orbit-one" aria-hidden="true" />
            <span className="balance-card-orbit orbit-two" aria-hidden="true" />
          </section>

          <section className="bank-panel quick-panel" aria-labelledby="quick-actions-title">
            <div className="bank-panel-heading">
              <div>
                <p className="bank-kicker">Make it happen</p>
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
                <strong>Request</strong>
                <small>Coming soon</small>
              </button>
              <button className="quick-action" type="button" disabled>
                <span className="quick-action-icon" aria-hidden="true">+</span>
                <strong>Add family</strong>
                <small>Coming soon</small>
              </button>
            </div>
          </section>

          <section className="circle-panel" id="circle" aria-labelledby="circle-title">
            <div className="circle-art" aria-hidden="true">
              <span className="circle-orb circle-orb-one" />
              <span className="circle-orb circle-orb-two" />
              <span className="circle-orb circle-orb-three" />
            </div>
            <div className="circle-copy">
              <p className="bank-kicker">Family circle</p>
              <h2 id="circle-title">Your people, all in one place.</h2>
              <p>
                Family connections and shared allowances aren’t available in this Testnet demo yet.
              </p>
            </div>
            <span className="circle-coming-soon">Coming soon</span>
          </section>

          <section className="bank-panel account-panel" id="account" aria-labelledby="account-title">
            <div className="bank-panel-heading">
              <div>
                <p className="bank-kicker">Your details</p>
                <h2 id="account-title">My account</h2>
              </div>
              <span className="account-status">Connected</span>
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
              Explore account on StellarExpert <span aria-hidden="true">↗</span>
            </a>
            <button className="logout-button" type="button" onClick={onLogout}>
              Log out
            </button>
          </section>

          <section className="bank-panel activity-panel" id="activity" aria-labelledby="activity-title">
            <div className="bank-panel-heading">
              <div>
                <p className="bank-kicker">Your wallet</p>
                <h2 id="activity-title">Recent activity</h2>
              </div>
              <span className="activity-soon">Testnet</span>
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
                Payment history isn't available yet. Your account activity will appear here when transactions are supported.
              </p>
            )}
          </section>

          {isNewWallet && wallet.recoverySecret && wallet.signerAddress && (
            <section className="recovery-banner" aria-labelledby="recovery-details-title">
              <div className="recovery-banner-icon" aria-hidden="true">!</div>
              <div>
                <h2 id="recovery-details-title">Download your login and recovery file</h2>
                <p>
                  This file includes your smart-account address and recovery key. Use it to log in;
                  no separate address entry is needed. Anyone with the key can control this account.
                </p>
              </div>
              <button
                className="recovery-download"
                type="button"
                onClick={() => downloadRecoveryDetails(wallet)}
              >
                Download login and recovery file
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
    </div>
  )
}

function downloadRecoveryDetails(wallet: ActiveWallet) {
  if (!wallet.recoverySecret || !wallet.signerAddress) return

  const content = formatEd25519RecoveryDetails({
    contractId: wallet.contractId,
    signerAddress: wallet.signerAddress,
    secretKey: wallet.recoverySecret,
    transactionHash: wallet.transactionHash,
  })
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'fampay-testnet-recovery-details.txt'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
