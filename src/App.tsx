import { useMemo, useState, type FormEvent } from 'react'
import './App.css'
import { WalletStatus } from './components/WalletStatus'
import { createSmartAccountKit } from './lib/smartAccountKit'

interface ActiveWallet {
  contractId: string
  transactionHash?: string
  action: 'created' | 'signed-in'
}

function App() {
  const kit = useMemo(() => createSmartAccountKit(), [])
  const [accountName, setAccountName] = useState('')
  const [pendingAction, setPendingAction] = useState<'create' | 'sign-in' | null>(null)
  const [activeWallet, setActiveWallet] = useState<ActiveWallet | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleCreateWallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!accountName.trim()) {
      setErrorMessage('Enter your name to create a wallet.')
      return
    }

    setPendingAction('create')
    setErrorMessage(null)

    try {
      const cleanName = accountName.trim()
      const result = await kit.createWallet('FamPay', cleanName, {
        autoSubmit: true,
        nickname: cleanName,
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
      })
    } catch (error) {
      setErrorMessage(getFriendlyError(error, 'create'))
    } finally {
      setPendingAction(null)
    }
  }

  async function handleSignIn() {
    setPendingAction('sign-in')
    setErrorMessage(null)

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
                {pendingAction === 'create' ? 'Creating account…' : 'Create account'}
              </button>
            </form>

            <div className="auth-divider"><span>Already have an account?</span></div>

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

        <footer className="card-footer">Stellar Testnet demo · no real money</footer>
      </section>
    </main>
  )
}

function getFriendlyError(error: unknown, action: 'create' | 'sign-in'): string {
  const detail = error instanceof Error ? error.message : ''
  const actionLabel = action === 'create' ? 'creating your account' : 'logging you in'

  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return action === 'create'
      ? 'No passkey was saved. Try again and approve the prompt on your device.'
      : 'No passkey was selected. Try again and choose the passkey for this wallet.'
  }

  if (error instanceof DOMException && error.name === 'NotSupportedError') {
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

export default App
