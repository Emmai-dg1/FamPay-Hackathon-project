import { useState, type FormEvent } from 'react'
import './App.css'
import { WalletStatus } from './components/WalletStatus'
import { createEd25519SmartAccount, generateEd25519RecoveryKey } from './lib/ed25519Account'

interface ActiveWallet {
  contractId: string
  transactionHash?: string
  authMethod: 'Ed25519 recovery key'
  recoverySecret?: string
}

function App() {
  const [accountName, setAccountName] = useState('')
  const [pendingAction, setPendingAction] = useState<'create-ed25519' | null>(null)
  const [activeWallet, setActiveWallet] = useState<ActiveWallet | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [ed25519Secret, setEd25519Secret] = useState<string | null>(null)
  const [recoveryKeySaved, setRecoveryKeySaved] = useState(false)

  function handlePrepareEd25519Account(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!accountName.trim()) {
      setErrorMessage('Enter your name to create a wallet.')
      return
    }

    setErrorMessage(null)
    setEd25519Secret(generateEd25519RecoveryKey())
    setRecoveryKeySaved(false)
  }

  async function handleCreateEd25519Account() {
    if (!ed25519Secret || !recoveryKeySaved) return

    setPendingAction('create-ed25519')
    setErrorMessage(null)

    try {
      const result = await createEd25519SmartAccount(ed25519Secret)
      setActiveWallet({
        ...result,
        authMethod: 'Ed25519 recovery key',
        recoverySecret: ed25519Secret,
      })
      setEd25519Secret(null)
      setRecoveryKeySaved(false)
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

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="page-title">
        <div className="brand" aria-label="FamPay">
          <span className="brand-mark" aria-hidden="true">f</span>
          <span>FamPay</span>
        </div>

        <header className="auth-heading">
          <p className="eyebrow">Stellar Testnet</p>
          <h1 id="page-title">Create your account</h1>
          <p className="auth-subtitle">
            Create a Stellar Testnet smart account with an Ed25519 recovery key.
          </p>
        </header>

        {activeWallet ? (
          <WalletStatus wallet={activeWallet} />
        ) : ed25519Secret ? (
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
              onClick={() => downloadRecoveryKey(ed25519Secret)}
            >
              Download recovery key
            </button>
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
                setErrorMessage(null)
              }}
              disabled={pendingAction !== null}
            >
              Cancel
            </button>
          </section>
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

function downloadRecoveryKey(secretKey: string) {
  const content = [
    'FamPay Stellar Testnet Ed25519 recovery key',
    '',
    'Keep this file private. Anyone with this key can control the associated account.',
    'This is a Testnet-only key. Do not use it on Mainnet.',
    '',
    `Secret key: ${secretKey}`,
    '',
  ].join('\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'fampay-testnet-recovery-key.txt'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default App
