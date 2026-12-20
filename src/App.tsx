import { useState, type ChangeEvent, type FormEvent } from 'react'
import './App.css'
import { WalletDashboard } from './components/WalletDashboard'
import {
  connectEd25519SmartAccount,
  createEd25519SmartAccount,
  generateEd25519RecoveryKey,
  parseEd25519RecoveryDetails,
} from './lib/ed25519Account'

interface ActiveWallet {
  contractId: string
  transactionHash?: string
  action: 'created' | 'signed-in'
  authMethod: 'Ed25519 recovery key'
  recoverySecret?: string
}

function App() {
  const [accountName, setAccountName] = useState('')
  const [pendingAction, setPendingAction] = useState<'create-ed25519' | 'login' | null>(null)
  const [activeWallet, setActiveWallet] = useState<ActiveWallet | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [ed25519Secret, setEd25519Secret] = useState<string | null>(null)
  const [recoveryKeySaved, setRecoveryKeySaved] = useState(false)
  const [recoveryKeyCopied, setRecoveryKeyCopied] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [loginRecoveryDetails, setLoginRecoveryDetails] = useState<{
    contractId: string
    secretKey: string
    transactionHash?: string
  } | null>(null)
  const [recoveryDetailsFileName, setRecoveryDetailsFileName] = useState('')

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

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!loginRecoveryDetails) return

    setPendingAction('login')
    setErrorMessage(null)

    try {
      const result = await connectEd25519SmartAccount(
        loginRecoveryDetails.secretKey,
        loginRecoveryDetails.contractId,
      )
      setActiveWallet({
        ...result,
        transactionHash: loginRecoveryDetails.transactionHash,
        action: 'signed-in',
        authMethod: 'Ed25519 recovery key',
      })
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
    setLoginRecoveryDetails(null)
    setRecoveryDetailsFileName('')
    setShowLogin(false)
    setErrorMessage(null)
  }

  if (activeWallet) {
    return <WalletDashboard wallet={activeWallet} onLogout={handleLogout} />
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        <div className="brand" aria-label="FamPay">
          <span className="brand-mark" aria-hidden="true">f</span>
          <span>FamPay</span>
        </div>

        <header className="auth-heading">
          <p className="eyebrow">Stellar Testnet</p>
          <h1 id="page-title">{showLogin ? 'Log in to your account' : 'Create your account'}</h1>
          <p className="auth-subtitle">
            {showLogin
              ? 'Connect with your Stellar Testnet recovery details.'
              : 'Create a Stellar Testnet smart account with an Ed25519 recovery key.'}
          </p>
        </header>

        {ed25519Secret ? (
          <section className="recovery-step" aria-labelledby="recovery-title">
            <h2 id="recovery-title">Save your recovery key</h2>
            <p>
              This key controls your Ed25519 smart account. FamPay will not store or recover it.
              Anyone with the key can control the account. This is a Testnet-only demo; never
              reuse this key on Mainnet.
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
                ? 'Funding and deploying on Stellar Testnet…'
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
          <form className="wallet-form" onSubmit={(event) => void handleLogin(event)}>
            <label htmlFor="recovery-details-file">Recovery details file</label>
            <input
              id="recovery-details-file"
              name="recoveryDetails"
              type="file"
              accept=".txt,text/plain"
              onChange={(event) => void handleRecoveryDetailsFile(event)}
              disabled={pendingAction !== null}
            />
            <p className="recovery-note">
              Choose the complete login and recovery file downloaded from your wallet after
              account creation. It contains your smart-account address and recovery key, so you
              do not need to enter the address. FamPay reads the file locally; it is never uploaded.
            </p>
            {recoveryDetailsFileName && (
              <p className="recovery-note">Loaded {recoveryDetailsFileName}</p>
            )}
            <button
              className="button button-primary"
              type="submit"
              disabled={!loginRecoveryDetails || pendingAction !== null}
            >
              {pendingAction === 'login' && <span className="spinner" aria-hidden="true" />}
              {pendingAction === 'login' ? 'Verifying on Stellar Testnet…' : 'Log in'}
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setShowLogin(false)
                setLoginRecoveryDetails(null)
                setRecoveryDetailsFileName('')
                setErrorMessage(null)
              }}
              disabled={pendingAction !== null}
            >
              Back to account creation
            </button>
          </form>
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

        <footer className="card-footer">Stellar Testnet demo · no real money</footer>
      </section>
    </main>
  )
}

export default App
