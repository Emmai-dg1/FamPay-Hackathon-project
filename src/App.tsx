import { useMemo, useState, type FormEvent } from 'react'
import './App.css'
import { createSmartAccountKit } from './lib/smartAccountKit'

interface CreatedWallet {
  contractId: string
  transactionHash: string
}

function App() {
  const kit = useMemo(() => createSmartAccountKit(), [])
  const [memberName, setMemberName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [createdWallet, setCreatedWallet] = useState<CreatedWallet | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleCreateWallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsCreating(true)
    setErrorMessage(null)

    try {
      const result = await kit.createWallet('FamPay', memberName.trim(), {
        autoSubmit: true,
      })

      if (!result.submitResult) {
        throw new Error('The deployment was not submitted. Please try again.')
      }

      if (!result.submitResult.success) {
        throw new Error(result.submitResult.error.message)
      }

      setCreatedWallet({
        contractId: result.contractId,
        transactionHash: result.submitResult.hash,
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        setErrorMessage('Passkey setup was cancelled or timed out. Please try again.')
      } else {
        setErrorMessage(
          error instanceof Error ? error.message : 'Wallet creation failed. Please try again.',
        )
      }
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="page-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="FamPay home">
          <span className="brand-mark" aria-hidden="true">
            f
          </span>
          FamPay
        </a>
        <span className="network-label">Stellar Testnet</span>
      </header>

      <main className="welcome-card" aria-labelledby="page-title">
        <p className="eyebrow">Phase 2 · passkey wallet</p>
        <h1 id="page-title">A family wallet, starting with you.</h1>
        <p className="welcome-copy">
          Create a test smart account with your device passkey. Your browser may ask for a
          fingerprint, face scan, or device PIN. No seed phrase is needed.
        </p>

        {!createdWallet ? (
          <form className="wallet-form" onSubmit={handleCreateWallet}>
            <label htmlFor="member-name">Family member name</label>
            <input
              id="member-name"
              name="memberName"
              type="text"
              autoComplete="name"
              maxLength={40}
              required
              value={memberName}
              onChange={(event) => setMemberName(event.target.value)}
              disabled={isCreating}
            />
            <button className="primary-button" type="submit" disabled={isCreating}>
              {isCreating ? 'Creating your passkey wallet…' : 'Create passkey wallet'}
            </button>
          </form>
        ) : (
          <section className="wallet-result" aria-live="polite">
            <h2>Testnet wallet created</h2>
            <p>Your smart account is deployed and ready for the next build phase.</p>
            <dl className="wallet-details">
              <div>
                <dt>Account ID</dt>
                <dd>{createdWallet.contractId}</dd>
              </div>
              <div>
                <dt>Deployment transaction</dt>
                <dd>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${createdWallet.transactionHash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {createdWallet.transactionHash}
                  </a>
                </dd>
              </div>
            </dl>
            <p className="proof-note">
              Save these details. They are the on-chain proof for this testnet account.
            </p>
          </section>
        )}

        {errorMessage && (
          <p className="error-note" role="alert">
            {errorMessage}
          </p>
        )}

        <p className="status-note">
          <span className="status-dot" aria-hidden="true" />
          Testnet only. Account creation is submitted by FamPay’s server-side relay; this page
          contains no relayer key.
        </p>
      </main>

      <footer className="site-footer">
        FamPay is an early hackathon build. Sending money and spending limits are not implemented
        yet.
      </footer>
    </div>
  )
}

export default App
