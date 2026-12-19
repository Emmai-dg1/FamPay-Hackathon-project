import type { FamilyRole } from './RoleSelector'

interface ActiveWallet {
  contractId: string
  transactionHash?: string
  action: 'created' | 'signed-in'
  role?: FamilyRole
}

interface WalletStatusProps {
  wallet: ActiveWallet
}

export function WalletStatus({ wallet }: WalletStatusProps) {
  const isNewWallet = wallet.action === 'created'

  return (
    <section className="wallet-status" aria-live="polite">
      <span className="success-mark" aria-hidden="true">✓</span>
      <h2>{isNewWallet ? 'Your wallet is ready' : 'Welcome back'}</h2>
      <p>
        {isNewWallet
          ? 'Your passkey wallet was created on Stellar Testnet.'
          : 'You are signed in with your passkey.'}
      </p>
      {wallet.role && (
        <p className="wallet-role">
          Profile label: {wallet.role === 'parent' ? 'Parent' : 'Family member'}
        </p>
      )}
      <dl className="wallet-details">
        <div>
          <dt>Wallet address</dt>
          <dd>{wallet.contractId}</dd>
        </div>
        {wallet.transactionHash && (
          <div>
            <dt>Creation transaction</dt>
            <dd>
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${wallet.transactionHash}`}
                target="_blank"
                rel="noreferrer"
              >
                View on Stellar Expert
              </a>
            </dd>
          </div>
        )}
      </dl>
      <p className="next-step-note">Your wallet dashboard is the next screen to build.</p>
    </section>
  )
}
