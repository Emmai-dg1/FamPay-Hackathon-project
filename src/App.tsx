import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import './App.css'
import heroImage from './assets/hero.png'
import { WalletDashboard } from './components/WalletDashboard'
import { readThemePreference, type ThemePreference } from './lib/theme'
import {
  connectEd25519SmartAccount,
  createEd25519SmartAccount,
  generateEd25519RecoveryKey,
  parseEd25519RecoveryDetails,
} from './lib/ed25519Account'

interface ActiveWallet {
  contractId: string
  transactionHash?: string
  fundingTransactionHash?: string
  fundingError?: string
  action: 'created' | 'signed-in'
  authMethod: 'Ed25519 recovery key'
  displayName?: string
  signerAddress?: string
  recoverySecret?: string
}

interface RecoveryDetails {
  contractId: string
  secretKey: string
  transactionHash?: string
}

function App() {
  const [theme, setTheme] = useState<ThemePreference>(readThemePreference)
  const [accountName, setAccountName] = useState('')
  const [pendingAction, setPendingAction] = useState<'create-ed25519' | 'login' | null>(null)
  const [activeWallet, setActiveWallet] = useState<ActiveWallet | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [ed25519Secret, setEd25519Secret] = useState<string | null>(null)
  const [recoveryKeySaved, setRecoveryKeySaved] = useState(false)
  const [recoveryKeyCopied, setRecoveryKeyCopied] = useState(false)
  const [showWelcome, setShowWelcome] = useState(true)
  const [showLogin, setShowLogin] = useState(false)
  const [loginRecoveryKey, setLoginRecoveryKey] = useState('')
  const [loginRecoveryDetails, setLoginRecoveryDetails] = useState<RecoveryDetails | null>(null)
  const [recoveryDetailsFileName, setRecoveryDetailsFileName] = useState('')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('fampay-theme', theme)
    } catch (error) {
      console.error('Unable to save the FamPay theme preference.', error)
    }
  }, [theme])

  function handlePrepareEd25519Account(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!accountName.trim()) {
      setErrorMessage('Enter your name to create a wallet.')
      return
    }

    setErrorMessage(null)
    setEd25519Secret(generateEd25519RecoveryKey())
    setRecoveryKeySaved(false)
    setRecoveryKeyCopied(false)
  }

  async function handleCopyRecoveryKey() {
    if (!ed25519Secret) return

    try {
      await navigator.clipboard.writeText(ed25519Secret)
      setRecoveryKeyCopied(true)
      setErrorMessage(null)
    } catch {
      setRecoveryKeyCopied(false)
      setErrorMessage('Could not copy the key. Select and copy the key shown above, then save it securely.')
    }
  }

  async function handleCreateEd25519Account() {
    if (!ed25519Secret || !recoveryKeySaved) return

    setPendingAction('create-ed25519')
    setErrorMessage(null)

    try {
      const result = await createEd25519SmartAccount(ed25519Secret)
      setActiveWallet({
        ...result,
        action: 'created',
        authMethod: 'Ed25519 recovery key',
        displayName: accountName.trim(),
        recoverySecret: ed25519Secret,
      })
      setEd25519Secret(null)
      setRecoveryKeySaved(false)
      setRecoveryKeyCopied(false)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'We could not deploy the Testnet account. Your recovery key is still available above; retry when the network is available.',
      )
    } finally {
      setPendingAction(null)
    }
  }

  async function handleLogin(
    event: FormEvent<HTMLFormElement>,
    recoveryDetails?: RecoveryDetails,
  ) {
    event.preventDefault()
    const secretKey = recoveryDetails?.secretKey ?? loginRecoveryKey
    if (!secretKey.trim()) return

    setPendingAction('login')
    setErrorMessage(null)

    try {
      const result = await connectEd25519SmartAccount(
        secretKey,
        recoveryDetails?.contractId,
      )
      setActiveWallet({
        ...result,
        transactionHash: recoveryDetails?.transactionHash,
        action: 'signed-in',
        authMethod: 'Ed25519 recovery key',
        recoverySecret: secretKey,
      })
      setLoginRecoveryKey('')
      setLoginRecoveryDetails(null)
      setRecoveryDetailsFileName('')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'We could not verify this recovery key on Stellar Testnet. Check your connection and try again.',
      )
    } finally {
      setPendingAction(null)
    }
  }

  async function handleRecoveryDetailsFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    setLoginRecoveryDetails(null)
    setRecoveryDetailsFileName('')
    setErrorMessage(null)

    if (file.size > 64 * 1024) {
      input.value = ''
      setErrorMessage('That file is too large. Choose the FamPay recovery-details text file.')
      return
    }

    let contents: string
    try {
      contents = await file.text()
    } catch {
      setErrorMessage('We could not read that file. Choose the FamPay recovery-details text file.')
      input.value = ''
      return
    }

    input.value = ''
    const details = parseEd25519RecoveryDetails(contents)
    if (!details) {
      setErrorMessage(
        'This file does not contain both the smart-account address and recovery key. Choose the login and recovery file downloaded from your wallet after account creation; you do not need to enter the address separately.',
      )
      return
    }

    setLoginRecoveryDetails(details)
    setRecoveryDetailsFileName(file.name)
  }

  function handleLogout() {
    setActiveWallet(null)
    setAccountName('')
    setEd25519Secret(null)
    setRecoveryKeySaved(false)
    setRecoveryKeyCopied(false)
    setLoginRecoveryKey('')
    setLoginRecoveryDetails(null)
    setRecoveryDetailsFileName('')
    setShowWelcome(true)
    setShowLogin(false)
    setErrorMessage(null)
  }

  if (activeWallet) {
    return (
      <WalletDashboard
        wallet={activeWallet}
        theme={theme}
        onThemeChange={setTheme}
        onLogout={handleLogout}
      />
    )
  }

  if (showWelcome) {
    return (
      <main className="welcome-page">
        <section className="welcome-card" aria-labelledby="welcome-title">
          <header className="welcome-header">
            <div className="brand" aria-label="FamPay">
              <span className="brand-mark" aria-hidden="true">f</span>
              <span>FamPay</span>
            </div>
            <nav className="welcome-nav" aria-label="Welcome page navigation">
              <a href="#how-it-works">How it works</a>
              <a href="#features">Features</a>
              <button
                type="button"
                onClick={() => {
                  setShowLogin(true)
                  setShowWelcome(false)
                  setErrorMessage(null)
                }}
              >
                Log in
              </button>
            </nav>
            <span className="welcome-network">
              <span className="network-dot" aria-hidden="true" />
              Stellar Testnet
            </span>
          </header>

          <div className="welcome-content">
            <div className="welcome-copy">
              <p className="eyebrow">A family wallet on Stellar</p>
              <h1 id="welcome-title">Welcome to FamPay</h1>
              <p className="welcome-description">
                Create or access your smart account on Stellar Testnet with a recovery key
                that stays with you.
              </p>
              <div className="welcome-actions">
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => {
                    setShowLogin(false)
                    setShowWelcome(false)
                    setErrorMessage(null)
                  }}
                >
                  Create a Testnet wallet
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    setShowLogin(true)
                    setShowWelcome(false)
                    setErrorMessage(null)
                  }}
                >
                  I already have a wallet
                </button>
              </div>
              <p className="welcome-disclaimer">
                Stellar Testnet · no real-money transfers
              </p>
            </div>

            <div className="welcome-art">
              <img
                className="welcome-hero-image"
                src={heroImage}
                alt="Layered illustration representing a FamPay smart wallet"
              />
              <div className="welcome-art-caption">
                <span className="network-dot" aria-hidden="true" />
                Your wallet, on Stellar Testnet
              </div>
            </div>
          </div>

          <footer className="welcome-footer">
            Your recovery key is yours. FamPay never stores it.
          </footer>
        </section>

        <section className="welcome-section" id="how-it-works" aria-labelledby="how-title">
          <div className="welcome-section-heading">
            <p className="eyebrow">Simple by design</p>
            <h2 id="how-title">How FamPay works</h2>
            <p>Get a Testnet smart account, keep your key safe, and explore wallet basics.</p>
          </div>
          <div className="welcome-steps">
            <article className="welcome-step">
              <span className="welcome-step-number" aria-hidden="true">01</span>
              <div className="welcome-step-illustration" aria-hidden="true">✳</div>
              <h3>Create your wallet</h3>
              <p>FamPay creates an Ed25519 recovery key in your browser and deploys a Stellar smart account.</p>
            </article>
            <article className="welcome-step">
              <span className="welcome-step-number" aria-hidden="true">02</span>
              <div className="welcome-step-illustration" aria-hidden="true">⌑</div>
              <h3>Save your recovery details</h3>
              <p>Keep your key private. Use it to log in again; FamPay never sends or stores the key.</p>
            </article>
            <article className="welcome-step">
              <span className="welcome-step-number" aria-hidden="true">03</span>
              <div className="welcome-step-illustration" aria-hidden="true">↗</div>
              <h3>Explore Testnet XLM</h3>
              <p>Check your live balance, share your receive address, and send Testnet XLM.</p>
            </article>
          </div>
        </section>

        <section className="welcome-section welcome-features" id="features" aria-labelledby="features-title">
          <div className="welcome-section-heading">
            <p className="eyebrow">Built for family wallets</p>
            <h2 id="features-title">The essentials in one place</h2>
          </div>
          <div className="welcome-feature-grid">
            <article className="welcome-feature">
              <span aria-hidden="true">◎</span>
              <h3>Smart account</h3>
              <p>View your Stellar account and its live Testnet XLM balance.</p>
            </article>
            <article className="welcome-feature">
              <span aria-hidden="true">⇄</span>
              <h3>Send and receive</h3>
              <p>Use separate screens to send XLM or share your account address.</p>
            </article>
            <article className="welcome-feature">
              <span aria-hidden="true">♡</span>
              <h3>Family profiles</h3>
              <p>Set up your profile and manage family requests when backend services are configured.</p>
            </article>
          </div>
          <div className="welcome-safety-note">
            <strong>Testnet only</strong>
            <span>
              XLM here has no real-world value. Daily spending limits and Mainnet wallet support
              are not available.
            </span>
          </div>
        </section>

        <footer className="welcome-page-footer">
          FamPay · Stellar Testnet · Never use a valuable or Mainnet recovery key here.
        </footer>
      </main>
    )
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        {!ed25519Secret && (
          <button
            className="auth-back"
            type="button"
            onClick={() => {
              setShowWelcome(true)
              setErrorMessage(null)
            }}
          >
            ← Back to welcome
          </button>
        )}
        <div className="brand" aria-label="FamPay">
          <span className="brand-mark" aria-hidden="true">f</span>
          <span>FamPay</span>
        </div>

        <header className="auth-heading">
          <p className="eyebrow">Stellar Testnet</p>
          <h1 id="page-title">{showLogin ? 'Log in to your account' : 'Create your account'}</h1>
          <p className="auth-subtitle">
            {showLogin
            ? 'Enter your recovery key to log in from any device.'
              : 'Create a Stellar Testnet smart account with an Ed25519 recovery key.'}
          </p>
        </header>

        {ed25519Secret ? (
          <section className="recovery-step" aria-labelledby="recovery-title">
            <h2 id="recovery-title">Save your recovery key</h2>
            <p>
              This key controls your Ed25519 smart account. FamPay will not store or recover it.
              Anyone with the key can control the account. This key is for Stellar Testnet only;
              never reuse it on Mainnet.
            </p>
            <code className="recovery-secret">{ed25519Secret}</code>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleCopyRecoveryKey()}
              disabled={pendingAction !== null}
            >
              {recoveryKeyCopied ? 'Recovery key copied' : 'Copy recovery key'}
            </button>
            <p className="recovery-note">
              Save this key before continuing. After the account is created, download the complete
              login and recovery file from your wallet. That file includes both the key and your
              smart-account address.
            </p>
            <label className="recovery-confirmation">
              <input
                type="checkbox"
                checked={recoveryKeySaved}
                onChange={(event) => setRecoveryKeySaved(event.target.checked)}
                disabled={pendingAction !== null}
              />
              I saved this key somewhere secure and can retrieve it later.
            </label>
            <button
              className="button button-primary"
              type="button"
              onClick={() => void handleCreateEd25519Account()}
              disabled={!recoveryKeySaved || pendingAction !== null}
            >
              {pendingAction === 'create-ed25519' && (
                <span className="spinner" aria-hidden="true" />
              )}
              {pendingAction === 'create-ed25519'
                ? 'Funding signer, deploying and funding account…'
                : 'Create Ed25519 account'}
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setEd25519Secret(null)
                setRecoveryKeySaved(false)
                setRecoveryKeyCopied(false)
                setErrorMessage(null)
              }}
              disabled={pendingAction !== null}
            >
              Cancel
            </button>
          </section>
        ) : showLogin ? (
          <>
            <form className="wallet-form" onSubmit={(event) => void handleLogin(event)}>
              <label htmlFor="login-recovery-key">Recovery secret key</label>
              <input
                id="login-recovery-key"
                name="recoveryKey"
                type="password"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                required
                placeholder="Paste your secret key (starts with S...)"
                value={loginRecoveryKey}
                onChange={(event) => setLoginRecoveryKey(event.target.value)}
                disabled={pendingAction !== null}
              />
              <p className="recovery-note">
                Use the S... secret shown when you created your wallet, not its G... signer address
                or C... smart-account address. The key is checked locally against Stellar Testnet.
              </p>
              <button
                className="button button-primary"
                type="submit"
                disabled={!loginRecoveryKey.trim() || pendingAction !== null}
              >
                {pendingAction === 'login' && <span className="spinner" aria-hidden="true" />}
                {pendingAction === 'login' ? 'Verifying on Stellar Testnet…' : 'Log in'}
              </button>
            </form>
            <details className="legacy-login">
              <summary>Log in with my recovery file</summary>
              <p className="recovery-note">
                Choose the FamPay recovery file downloaded after wallet creation. It works for new
                and older wallets and provides both the key and account address.
              </p>
              <form
                className="wallet-form"
                onSubmit={(event) => void handleLogin(event, loginRecoveryDetails ?? undefined)}
              >
                <label htmlFor="recovery-details-file">FamPay recovery file</label>
                <input
                  id="recovery-details-file"
                  name="recoveryDetails"
                  type="file"
                  accept=".txt,text/plain"
                  onChange={(event) => void handleRecoveryDetailsFile(event)}
                  disabled={pendingAction !== null}
                />
                {recoveryDetailsFileName && (
                  <p className="recovery-note">Loaded {recoveryDetailsFileName}</p>
                )}
                <button
                  className="button button-secondary"
                  type="submit"
                  disabled={!loginRecoveryDetails || pendingAction !== null}
                >
                  {pendingAction === 'login' && <span className="spinner" aria-hidden="true" />}
                  Log in with recovery file
                </button>
              </form>
            </details>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setShowLogin(false)
                setLoginRecoveryKey('')
                setLoginRecoveryDetails(null)
                setRecoveryDetailsFileName('')
                setErrorMessage(null)
              }}
              disabled={pendingAction !== null}
            >
              Back to account creation
            </button>
          </>
        ) : (
          <>
            <form className="wallet-form" onSubmit={handlePrepareEd25519Account}>
              <label htmlFor="account-name">Your name</label>
              <input
                id="account-name"
                name="accountName"
                type="text"
                autoComplete="name"
                maxLength={40}
                required
                placeholder="Your name"
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
                disabled={pendingAction !== null}
              />
              <button
                className="button button-primary"
                type="submit"
                disabled={pendingAction !== null}
              >
                Create with Ed25519 recovery key
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  setShowLogin(true)
                  setErrorMessage(null)
                }}
              >
                Already have an account? Log in
              </button>
            </form>
          </>
        )}

        {errorMessage && (
          <p className="error-note" role="alert">
            {errorMessage}
          </p>
        )}

        <footer className="card-footer">Stellar Testnet · no real-money transfers</footer>
      </section>
    </main>
  )
}

export default App
