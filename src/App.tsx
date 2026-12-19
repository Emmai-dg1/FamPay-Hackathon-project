import { useMemo, useState, type FormEvent } from 'react'
import './App.css'
import { WalletStatus } from './components/WalletStatus'
import { createEd25519SmartAccount, generateEd25519RecoveryKey } from './lib/ed25519Account'
import { createSmartAccountKit } from './lib/smartAccountKit'

interface ActiveWallet {
  contractId: string
  transactionHash?: string
  action: 'created' | 'signed-in'
  authMethod: 'Passkey' | 'Ed25519 recovery key'
  recoverySecret?: string
}

function App() {
  const kit = useMemo(() => createSmartAccountKit(), [])
  const [accountName, setAccountName] = useState('')
  const [pendingAction, setPendingAction] = useState<
    'create' | 'create-platform' | 'create-external' | 'create-ed25519' | 'sign-in' | null
  >(null)
  const [activeWallet, setActiveWallet] = useState<ActiveWallet | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showSecurityKeyFallback, setShowSecurityKeyFallback] = useState(false)
  const [ed25519Secret, setEd25519Secret] = useState<string | null>(null)
  const [recoveryKeySaved, setRecoveryKeySaved] = useState(false)

  async function handleCreateWallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await createWallet()
  }

  async function createWallet(
    authenticatorAttachment?: 'platform' | 'cross-platform',
  ) {
    if (!accountName.trim()) {
      setErrorMessage('Enter your name to create a wallet.')
      return
    }

    setPendingAction(
      authenticatorAttachment === 'platform'
        ? 'create-platform'
        : authenticatorAttachment === 'cross-platform'
          ? 'create-external'
          : 'create',
    )
    setErrorMessage(null)
    setShowSecurityKeyFallback(false)

    try {
      const cleanName = accountName.trim()
      const result = await kit.createWallet('FamPay', cleanName, {
        autoSubmit: true,
        nickname: cleanName,
        ...(authenticatorAttachment
          ? { authenticatorSelection: { authenticatorAttachment } }
          : {}),
      })

      if (!result.submitResult) {
        throw new Error('The deployment was not submitted. Please try again.')
      }

      if (!result.submitResult.success) {
        throw new Error(result.submitResult.error.message)
      }

      setActiveWallet({
        contractId: result.contractId,
        transactionHash: result.submitResult.hash,
        action: 'created',
        authMethod: 'Passkey',
      })
    } catch (error) {
      setErrorMessage(getFriendlyError(error, 'create'))
      setShowSecurityKeyFallback(isPasskeyDismissal(error))
    } finally {
      setPendingAction(null)
    }
  }

  function handlePrepareEd25519Account() {
    if (!accountName.trim()) {
      setErrorMessage('Enter your name to create a wallet.')
      return
    }

    setErrorMessage(null)
    setShowSecurityKeyFallback(false)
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
        action: 'created',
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

  async function handleSignIn() {
    setPendingAction('sign-in')
    setErrorMessage(null)
    setShowSecurityKeyFallback(false)

    try {
      const result = await kit.connectWallet({ prompt: true })
      if (!result) {
        setErrorMessage(
          'We could not find a wallet for that passkey. Try another passkey, or create a wallet on this device.',
        )
        return
      }

      setActiveWallet({
        contractId: result.contractId,
        action: 'signed-in',
        authMethod: 'Passkey',
      })
    } catch (error) {
      setErrorMessage(getFriendlyError(error, 'sign-in'))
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
          <p className="auth-subtitle">Use a passkey. No seed phrase needed.</p>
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
            <form className="wallet-form" onSubmit={handleCreateWallet}>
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
                {pendingAction === 'create' && <span className="spinner" aria-hidden="true" />}
                {pendingAction === 'create' ? 'Creating passkey account…' : 'Create with passkey'}
              </button>
            </form>

            <button
              className="button button-secondary"
              type="button"
              onClick={handlePrepareEd25519Account}
              disabled={pendingAction !== null}
            >
              Create with Ed25519 recovery key
            </button>

            <div className="auth-divider"><span>Already have a passkey account?</span></div>

            <button
              className="button button-secondary"
              type="button"
              onClick={handleSignIn}
              disabled={pendingAction !== null}
            >
              {pendingAction === 'sign-in' && <span className="spinner" aria-hidden="true" />}
              {pendingAction === 'sign-in' ? 'Checking your passkey…' : 'Log in with passkey'}
            </button>
          </>
        )}

        {errorMessage && (
          <p className="error-note" role="alert">
            {errorMessage}
          </p>
        )}

        {showSecurityKeyFallback && (
          <>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void createWallet('platform')}
              disabled={pendingAction !== null}
            >
              {pendingAction === 'create-platform' && (
                <span className="spinner" aria-hidden="true" />
              )}
              {pendingAction === 'create-platform'
                ? 'Waiting for Windows Hello…'
                : 'Try Windows Hello on this device'}
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void createWallet('cross-platform')}
              disabled={pendingAction !== null}
            >
              {pendingAction === 'create-external' && (
                <span className="spinner" aria-hidden="true" />
              )}
              {pendingAction === 'create-external'
                ? 'Waiting for security key or another device…'
                : 'Try a security key or another device'}
            </button>
          </>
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

function getFriendlyError(error: unknown, action: 'create' | 'sign-in'): string {
  const detail = error instanceof Error ? error.message : ''
  const actionLabel = action === 'create' ? 'creating your account' : 'logging you in'

  if (isPasskeyDismissal(error)) {
    return action === 'create'
      ? 'Passkey creation was cancelled or your passkey provider could not complete it. In Chrome, choose "Save another way" and try Windows Hello or a security key, or check your Google Password Manager connection.'
      : 'Passkey sign-in was cancelled or your passkey provider could not complete it. Try again and choose the passkey for this wallet.'
  }

  if (hasErrorName(error, 'NotSupportedError')) {
    return 'Passkeys are not available here. Open FamPay in a supported browser on a secure connection.'
  }

  if (/CHANNELS_API_KEY|relay is not configured/i.test(detail)) {
    return 'The testnet relay is not set up yet. Please try again later.'
  }

  if (/network|fetch|rpc|timeout|unavailable/i.test(detail)) {
    return 'We cannot reach Stellar Testnet right now. Check your connection and try again.'
  }

  if (action === 'sign-in' && /not found|no wallet|credential/i.test(detail)) {
    return 'We could not find a wallet for that passkey. Try another passkey, or create a wallet on this device.'
  }

  return `We could not finish ${actionLabel}. Please try again. If it keeps happening, check your connection.`
}

function isPasskeyDismissal(error: unknown): boolean {
  return hasErrorName(error, 'NotAllowedError') || hasErrorName(error, 'AbortError')
}

function hasErrorName(error: unknown, name: string): boolean {
  const visited = new Set<object>()
  let current = error

  while (current !== null && typeof current === 'object' && !visited.has(current)) {
    visited.add(current)
    if ('name' in current && current.name === name) return true
    current = 'cause' in current ? current.cause : undefined
  }

  return false
}

export default App
