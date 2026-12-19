import { useMemo, useState, type FormEvent } from 'react'
import './App.css'
import { RoleSelector, type FamilyRole } from './components/RoleSelector'
import { WalletStatus } from './components/WalletStatus'
import { createSmartAccountKit } from './lib/smartAccountKit'

interface ActiveWallet {
  contractId: string
  transactionHash?: string
  action: 'created' | 'signed-in'
  role?: FamilyRole
}

function App() {
  const kit = useMemo(() => createSmartAccountKit(), [])
  const [memberName, setMemberName] = useState('')
  const [role, setRole] = useState<FamilyRole>('parent')
  const [pendingAction, setPendingAction] = useState<'create' | 'sign-in' | null>(null)
  const [activeWallet, setActiveWallet] = useState<ActiveWallet | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleCreateWallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!memberName.trim()) {
      setErrorMessage('Enter your name to create a wallet.')
      return
    }

    setPendingAction('create')
    setErrorMessage(null)

    try {
      const cleanName = memberName.trim()
      const roleLabel = role === 'parent' ? 'Parent' : 'Family member'
      const result = await kit.createWallet('FamPay', cleanName, {
        autoSubmit: true,
        nickname: `${roleLabel} - ${cleanName}`,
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
        role,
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
          <h1 id="page-title">Money for your family, no seed phrase.</h1>
        </header>

        {activeWallet ? (
          <WalletStatus wallet={activeWallet} />
        ) : (
          <>
            <section className="auth-option" aria-labelledby="create-title">
              <h2 id="create-title">Create wallet</h2>
              <form className="wallet-form" onSubmit={handleCreateWallet}>
                <label htmlFor="member-name">Your name</label>
                <input
                  id="member-name"
                  name="memberName"
                  type="text"
                  autoComplete="name"
                  maxLength={40}
                  required
                  placeholder="e.g. Alex"
                  value={memberName}
                  onChange={(event) => setMemberName(event.target.value)}
                  disabled={pendingAction !== null}
                />

                <RoleSelector role={role} onChange={setRole} disabled={pendingAction !== null} />
                <p className="role-note">Role is a demo label; access rules are not set up yet.</p>

                <button
                  className="button button-primary"
                  type="submit"
                  disabled={pendingAction !== null}
                >
                  {pendingAction === 'create' && <span className="spinner" aria-hidden="true" />}
                  {pendingAction === 'create' ? 'Creating wallet…' : 'Create passkey'}
                </button>
              </form>
            </section>

            <div className="auth-divider"><span>Already have a wallet?</span></div>

            <button
              className="button button-secondary"
              type="button"
              onClick={handleSignIn}
              disabled={pendingAction !== null}
            >
              {pendingAction === 'sign-in' && <span className="spinner" aria-hidden="true" />}
              {pendingAction === 'sign-in' ? 'Checking your passkey…' : 'Sign in with passkey'}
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
  const actionLabel = action === 'create' ? 'creating your wallet' : 'signing you in'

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
