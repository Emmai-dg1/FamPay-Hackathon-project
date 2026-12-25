import { useCallback, useEffect, useState, type FormEvent } from 'react'
import heroImage from '../assets/hero.png'
import {
  authenticateProfileSession,
  createFamilyRequest,
  getFamilyData,
  getProfile,
  logoutProfileSession,
  respondToFamilyRequest,
  saveProfile,
  searchFamilyProfiles,
  type FamilyData,
  type FamilyProfile,
  type Profile,
} from '../lib/profileApi'
import { fetchTestnetXlmBalance } from '../lib/stellarBalance'
import {
  fundTestnetSmartAccount,
  formatEd25519RecoveryDetails,
  sendTestnetXlm,
  type TestnetRecipientType,
} from '../lib/ed25519Account'
import { isThemePreference, type ThemePreference } from '../lib/theme'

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

type DashboardView = 'home' | 'activity' | 'profile' | 'payments' | 'send' | 'receive'

interface WalletBalances {
  smartAccount: string | null
  stellarAccount: string | null
}

interface DashboardSlide {
  eyebrow: string
  title: string
  description: string
  icon: string
}

interface WalletDashboardProps {
  wallet: ActiveWallet
  theme: ThemePreference
  onThemeChange: (theme: ThemePreference) => void
  onLogout: () => void
}

const EMPTY_PROFILE: Profile = { displayName: '', phone: '', email: '' }
const EMPTY_FAMILY_DATA: FamilyData = { incoming: [], outgoing: [], family: [] }
const EMPTY_BALANCES: WalletBalances = { smartAccount: null, stellarAccount: null }
const DASHBOARD_SLIDES: DashboardSlide[] = [
  {
    eyebrow: 'Made for your family',
    title: 'A wallet that keeps things clear.',
    description: 'See your smart-account and Stellar balances together, in one place.',
    icon: '◈',
  },
  {
    eyebrow: 'Send and receive',
    title: 'Your money, moving simply.',
    description: 'Choose a smart account or public key and always know where XLM arrives.',
    icon: '↗',
  },
  {
    eyebrow: 'Your keys stay yours',
    title: 'Built around your control.',
    description: 'Sign in with your recovery key. FamPay never stores or sends it.',
    icon: '⌑',
  },
]
const TRANSFER_RELAY_URL = import.meta.env.DEV
  ? 'https://fam-pay-hackathon-project.vercel.app/api/transfer'
  : '/api/transfer'

export function WalletDashboard({
  wallet,
  theme,
  onThemeChange,
  onLogout,
}: WalletDashboardProps) {
  const [profile, setProfile] = useState<Profile>({
    ...EMPTY_PROFILE,
    displayName: wallet.displayName ?? '',
  })
  const [view, setView] = useState<DashboardView>('home')
  const [viewHistory, setViewHistory] = useState<DashboardView[]>([])
  const [activeDashboardSlide, setActiveDashboardSlide] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileReady, setProfileReady] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [profileMessage, setProfileMessage] = useState<string | null>(null)
  const [profileSaving, setProfileSaving] = useState(false)
  const [balance, setBalance] = useState<WalletBalances>(EMPTY_BALANCES)
  const [balanceLoading, setBalanceLoading] = useState(true)
  const [balanceError, setBalanceError] = useState<string | null>(null)
  const [familyData, setFamilyData] = useState<FamilyData>(EMPTY_FAMILY_DATA)
  const [familyLoading, setFamilyLoading] = useState(false)
  const [familyError, setFamilyError] = useState<string | null>(null)
  const [searchName, setSearchName] = useState('')
  const [searchResults, setSearchResults] = useState<FamilyProfile[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [searching, setSearching] = useState(false)
  const [activeFamilyRequest, setActiveFamilyRequest] = useState<string | null>(null)
  const [sendRecipientType, setSendRecipientType] =
    useState<TestnetRecipientType>('smart-account-address')
  const [sendRecipient, setSendRecipient] = useState('')
  const [sendAmount, setSendAmount] = useState('')
  const [sendLoading, setSendLoading] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [sendSuccess, setSendSuccess] = useState<string | null>(null)
  const [sendTransactionHash, setSendTransactionHash] = useState<string | null>(null)
  const [receiveMessage, setReceiveMessage] = useState<string | null>(null)
  const [fundingTransactionHash, setFundingTransactionHash] = useState(
    wallet.fundingTransactionHash,
  )
  const [fundingError, setFundingError] = useState(wallet.fundingError ?? null)
  const [fundingLoading, setFundingLoading] = useState(false)

  const refreshBalance = useCallback(async (showLoading = true) => {
    if (!wallet.signerAddress) {
      setBalanceError('The signer address is unavailable. Log in again to check your balance.')
      if (showLoading) setBalanceLoading(false)
      return
    }

    if (showLoading) setBalanceLoading(true)
    setBalanceError(null)
    try {
      const [smartAccount, stellarAccount] = await Promise.allSettled([
        fetchTestnetXlmBalance(wallet.contractId, wallet.signerAddress),
        fetchTestnetXlmBalance(wallet.signerAddress, wallet.signerAddress),
      ])
      setBalance((current) => ({
        smartAccount: smartAccount.status === 'fulfilled'
          ? smartAccount.value
          : current.smartAccount,
        stellarAccount: stellarAccount.status === 'fulfilled'
          ? stellarAccount.value
          : current.stellarAccount,
      }))
      const errors = [
        smartAccount.status === 'rejected'
          ? `Smart-account balance: ${errorMessage(smartAccount.reason, 'unavailable')}`
          : null,
        stellarAccount.status === 'rejected'
          ? `Stellar public-key balance: ${errorMessage(stellarAccount.reason, 'unavailable')}`
          : null,
      ].filter((message): message is string => message !== null)
      setBalanceError(errors.length > 0 ? errors.join(' ') : null)
    } finally {
      if (showLoading) setBalanceLoading(false)
    }
  }, [wallet.contractId, wallet.signerAddress])

  const refreshFamilyData = useCallback(async (showLoading = true) => {
    if (!profileReady) return
    if (showLoading) setFamilyLoading(true)
    try {
      setFamilyData(await getFamilyData())
      setFamilyError(null)
    } catch (error) {
      setFamilyError(errorMessage(error, 'Could not load family requests.'))
    } finally {
      if (showLoading) setFamilyLoading(false)
    }
  }, [profileReady])

  useEffect(() => {
    let active = true

    async function initializeProfile() {
      if (!wallet.recoverySecret || !wallet.signerAddress) {
        setProfileError('Sign in again to securely connect your FamPay profile.')
        return
      }

      try {
        await authenticateProfileSession({
          contractId: wallet.contractId,
          signerAddress: wallet.signerAddress,
          secretKey: wallet.recoverySecret,
        })
        const savedProfile = await getProfile()
        const currentProfile = savedProfile ?? (
          wallet.displayName
            ? await saveProfile({ ...EMPTY_PROFILE, displayName: wallet.displayName })
            : null
        )
        if (!active) return
        if (currentProfile) setProfile(currentProfile)
        setProfileReady(true)
        try {
          setFamilyData(await getFamilyData())
        } catch (error) {
          setFamilyError(errorMessage(error, 'Could not load family requests.'))
        }
      } catch (error) {
        if (active) {
          setProfileError(errorMessage(error, 'Could not connect to FamPay profile services.'))
        }
      }
    }

    void initializeProfile()
    return () => {
      active = false
    }
  }, [
    wallet.contractId,
    wallet.displayName,
    wallet.recoverySecret,
    wallet.signerAddress,
  ])

  useEffect(() => {
    void Promise.resolve().then(() => refreshBalance())
  }, [refreshBalance])

  useEffect(() => {
    const refreshVisibleBalances = () => {
      if (document.visibilityState === 'visible') void refreshBalance(false)
    }
    const interval = window.setInterval(refreshVisibleBalances, 20_000)
    window.addEventListener('focus', refreshVisibleBalances)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshVisibleBalances)
    }
  }, [refreshBalance])

  useEffect(() => {
    if (view !== 'home' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const interval = window.setInterval(() => {
      setActiveDashboardSlide((current) => (current + 1) % DASHBOARD_SLIDES.length)
    }, 6500)
    return () => window.clearInterval(interval)
  }, [view])

  useEffect(() => {
    if (!profileReady) return
    const refreshVisibleFamilyData = () => {
      if (document.visibilityState === 'visible') void refreshFamilyData(false)
    }
    const interval = window.setInterval(refreshVisibleFamilyData, 8_000)
    window.addEventListener('focus', refreshVisibleFamilyData)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshVisibleFamilyData)
    }
  }, [profileReady, refreshFamilyData])

  const displayName = profile.displayName.trim() || wallet.displayName?.trim() || ''
  const firstName = displayName.split(/\s+/)[0] || 'there'
  const avatarLetter = displayName.charAt(0).toUpperCase() || 'F'
  const signerAddress = wallet.signerAddress
  const accountUrl = `https://stellar.expert/explorer/testnet/contract/${wallet.contractId}`
  const stellarAccountUrl = signerAddress
    ? `https://stellar.expert/explorer/testnet/account/${signerAddress}`
    : null
  const incomingFamilyCount = familyData.incoming.length

  function navigateTo(nextView: DashboardView) {
    if (nextView === view) return
    setViewHistory((history) => [...history, view])
    setView(nextView)
    setMenuOpen(false)
    setProfileMessage(null)
  }

  function navigateBack() {
    const previousView = viewHistory[viewHistory.length - 1]
    setViewHistory((history) => history.slice(0, -1))
    setView(previousView ?? 'home')
    setMenuOpen(false)
    setProfileMessage(null)
  }

  function navigateHome() {
    setView('home')
    setViewHistory([])
    setMenuOpen(false)
    setProfileMessage(null)
  }

  async function handleRetryFunding() {
    if (!wallet.recoverySecret) {
      setFundingError('Sign in again with your recovery key before funding this account.')
      return
    }

    setFundingLoading(true)
    setFundingError(null)
    try {
      const hash = await fundTestnetSmartAccount(wallet.recoverySecret, wallet.contractId)
      setFundingTransactionHash(hash)
      await refreshBalance()
    } catch (error) {
      setFundingError(errorMessage(error, 'Could not fund this Testnet smart account.'))
    } finally {
      setFundingLoading(false)
    }
  }

  async function handleProfileSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileMessage(null)
    setProfileError(null)
    setProfileSaving(true)
    try {
      const saved = await saveProfile(profile)
      setProfile(saved)
      setProfileMessage('Your profile has been saved.')
    } catch (error) {
      setProfileError(errorMessage(error, 'Could not save your profile.'))
    } finally {
      setProfileSaving(false)
    }
  }

  async function handleFamilySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFamilyError(null)
    setSearching(true)
    try {
      setSearchResults(await searchFamilyProfiles(searchName))
      setHasSearched(true)
    } catch (error) {
      setFamilyError(errorMessage(error, 'Could not search FamPay members.'))
    } finally {
      setSearching(false)
    }
  }

  async function handleSendFamilyRequest(member: FamilyProfile) {
    setActiveFamilyRequest(member.walletId)
    setFamilyError(null)
    try {
      await createFamilyRequest(member.walletId)
      setSearchResults((current) => current.filter((entry) => entry.walletId !== member.walletId))
      await refreshFamilyData()
    } catch (error) {
      setFamilyError(errorMessage(error, 'Could not send this family request.'))
    } finally {
      setActiveFamilyRequest(null)
    }
  }

  async function handleFamilyResponse(requestId: string, status: 'accepted' | 'declined') {
    setActiveFamilyRequest(requestId)
    setFamilyError(null)
    try {
      await respondToFamilyRequest(requestId, status)
      await refreshFamilyData()
    } catch (error) {
      setFamilyError(errorMessage(error, 'Could not update this family request.'))
    } finally {
      setActiveFamilyRequest(null)
    }
  }

  async function handleSendXlm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSendError(null)
    setSendSuccess(null)
    setSendTransactionHash(null)
    if (!wallet.recoverySecret) {
      setSendError('Log in again with your recovery key before sending.')
      return
    }

    const amount = Number(sendAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setSendError('Enter an amount greater than zero.')
      return
    }

    setSendLoading(true)
    try {
      const result = await sendTestnetXlm(
        wallet.recoverySecret,
        wallet.contractId,
        sendRecipient.trim(),
        amount,
        sendRecipientType,
        TRANSFER_RELAY_URL,
      )
      setSendSuccess('Payment confirmed on Stellar Testnet.')
      setSendTransactionHash(result.transactionHash)
      setSendRecipient('')
      setSendAmount('')
      await refreshBalance()
    } catch (error) {
      setSendError(errorMessage(error, 'Could not send the XLM payment.'))
    } finally {
      setSendLoading(false)
    }
  }

  async function handleCopyReceiveAddress(address: string, addressName: string) {
    try {
      await navigator.clipboard.writeText(address)
      setReceiveMessage(`${addressName} copied to clipboard.`)
    } catch {
      setReceiveMessage(`Could not copy the ${addressName.toLowerCase()}. Select it and copy it manually.`)
    }
  }

  async function handleLogout() {
    try {
      await logoutProfileSession()
    } catch (error) {
      console.error('Unable to end the FamPay profile session cleanly.', error)
    }
    onLogout()
  }

  return (
    <div className="bank-app">
      <main className="bank-main" id="overview">
        <header className="bank-topbar">
          <a className="bank-brand" href="#overview" onClick={navigateHome} aria-label="FamPay home">
            <span className="brand-mark" aria-hidden="true">f</span>
            <span>FamPay</span>
          </a>
          <nav className="dashboard-nav" aria-label="Dashboard navigation">
            <button
              className="dashboard-nav-button"
              type="button"
              onClick={navigateBack}
              disabled={viewHistory.length === 0}
            >
              <span aria-hidden="true">←</span>
              <span className="dashboard-nav-label">Back</span>
            </button>
            <button
              className="dashboard-nav-button"
              type="button"
              onClick={navigateHome}
              aria-current={view === 'home' ? 'page' : undefined}
            >
              <span aria-hidden="true">⌂</span>
              <span className="dashboard-nav-label">Home</span>
            </button>
          </nav>
          <span className="network-pill">
            <span className="network-dot" aria-hidden="true" />
            Stellar Testnet
          </span>
          <div className="profile-menu-wrap">
            <button
              className="profile-menu-trigger"
              type="button"
              aria-label={`Open profile options${displayName ? ` for ${displayName}` : ''}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="profile-avatar" aria-hidden="true">{avatarLetter}</span>
              <span className="profile-menu-name">{displayName || 'Your profile'}</span>
              <span className="profile-menu-chevron" aria-hidden="true">⌄</span>
            </button>
            {menuOpen && (
              <div className="profile-menu" role="menu" aria-label="Profile options">
                <div className="profile-menu-heading">
                  <strong>{displayName || 'Set up your profile'}</strong>
                  <small>Stellar Testnet account</small>
                </div>
                <button type="button" role="menuitem" onClick={() => navigateTo('activity')}>
                  Activity
                </button>
                <button type="button" role="menuitem" onClick={() => navigateTo('profile')}>
                  <span>Profile and family</span>
                  {incomingFamilyCount > 0 && (
                    <span className="family-menu-count" aria-label={`${incomingFamilyCount} incoming requests`}>
                      {incomingFamilyCount}
                    </span>
                  )}
                </button>
                <button type="button" role="menuitem" onClick={() => navigateTo('payments')}>
                  Payments
                </button>
                <button
                  className="profile-menu-logout"
                  type="button"
                  role="menuitem"
                  onClick={() => void handleLogout()}
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        </header>

        {profileError && (
          <p className="service-notice" role="alert">
            {profileError}
          </p>
        )}

        {view === 'home' && (
          <div className="dashboard-content">
            <section className="welcome-panel">
              <p className="bank-kicker">Your account</p>
              <h1>Hi, {firstName}!</h1>
              <p className="bank-subtitle">Here’s your FamPay wallet at a glance.</p>
            </section>

            <section
              className={`dashboard-carousel dashboard-slide-${activeDashboardSlide}`}
              aria-label="FamPay highlights"
              aria-roledescription="carousel"
            >
              <div className="dashboard-carousel-backdrop" aria-hidden="true">
                <span className="dashboard-backdrop-slide backdrop-one" />
                <span className="dashboard-backdrop-slide backdrop-two" />
                <span className="dashboard-backdrop-slide backdrop-three" />
              </div>
              <span className="dashboard-carousel-watermark" aria-hidden="true">FamPay</span>
              <div className="dashboard-carousel-copy" aria-live="polite">
                <p className="dashboard-carousel-eyebrow">{DASHBOARD_SLIDES[activeDashboardSlide]?.eyebrow}</p>
                <h2>{DASHBOARD_SLIDES[activeDashboardSlide]?.title}</h2>
                <p>{DASHBOARD_SLIDES[activeDashboardSlide]?.description}</p>
              </div>
              <div className="dashboard-carousel-art" aria-hidden="true">
                <img src={heroImage} alt="" />
                <span className="dashboard-carousel-icon">
                  {DASHBOARD_SLIDES[activeDashboardSlide]?.icon}
                </span>
              </div>
              <div className="dashboard-carousel-controls" role="group" aria-label="Highlight slides">
                <button
                  type="button"
                  aria-label="Previous highlight"
                  onClick={() => setActiveDashboardSlide(
                    (activeDashboardSlide + DASHBOARD_SLIDES.length - 1) % DASHBOARD_SLIDES.length,
                  )}
                >
                  ←
                </button>
                {DASHBOARD_SLIDES.map((slide, index) => (
                  <button
                    key={slide.eyebrow}
                    type="button"
                    className="dashboard-carousel-dot"
                    aria-label={`Show highlight ${index + 1}`}
                    aria-current={index === activeDashboardSlide ? 'true' : undefined}
                    onClick={() => setActiveDashboardSlide(index)}
                  />
                ))}
                <button
                  type="button"
                  aria-label="Next highlight"
                  onClick={() => setActiveDashboardSlide(
                    (activeDashboardSlide + 1) % DASHBOARD_SLIDES.length,
                  )}
                >
                  →
                </button>
              </div>
            </section>

            <section className="bank-panel quick-panel" aria-labelledby="quick-actions-title">
              <div className="bank-panel-heading">
                <div>
                  <p className="bank-kicker">Your wallet</p>
                  <h2 id="quick-actions-title">Quick actions</h2>
                </div>
              </div>
              <div className="quick-actions">
                <button
                  className="quick-action"
                  type="button"
                  onClick={() => navigateTo('send')}
                >
                  <span className="quick-action-icon" aria-hidden="true">↑</span>
                  <strong>Send</strong>
                  <small>Send Testnet XLM</small>
                </button>
                <button
                  className="quick-action"
                  type="button"
                  onClick={() => navigateTo('receive')}
                >
                  <span className="quick-action-icon" aria-hidden="true">↓</span>
                  <strong>Receive</strong>
                  <small>Share your address</small>
                </button>
              </div>
            </section>

            <section className="bank-panel account-overview" aria-labelledby="account-title">
              <div className="bank-panel-heading">
                <div>
                  <p className="bank-kicker">Balances and account</p>
                  <h2 id="account-title">Your FamPay wallet</h2>
                </div>
                <span className="account-status">Connected</span>
              </div>
              <div className="account-balance-grid">
                <article className="account-balance-tile smart-balance-tile">
                  <span>FamPay smart account · C...</span>
                  <strong>
                    {balanceLoading && balance.smartAccount === null
                      ? 'Loading…'
                      : balance.smartAccount ?? '—'}
                    <small> XLM</small>
                  </strong>
                  <p>Send here to receive XLM in your FamPay balance.</p>
                </article>
                {signerAddress && (
                  <article className="account-balance-tile stellar-balance-tile">
                    <span>Stellar public account · G...</span>
                    <strong>
                      {balanceLoading && balance.stellarAccount === null
                        ? 'Loading…'
                        : balance.stellarAccount ?? '—'}
                      <small> XLM</small>
                    </strong>
                    <p>Transfers to your public key appear in this balance.</p>
                  </article>
                )}
              </div>
              {balanceError && <p className="account-balance-error" role="status">{balanceError}</p>}
              <dl className="account-facts">
                <div>
                  <dt>Sign-in method</dt>
                  <dd>{wallet.authMethod}</dd>
                </div>
                <div>
                  <dt>Smart-account address</dt>
                  <dd><code>{wallet.contractId}</code></dd>
                </div>
                {signerAddress && (
                  <div>
                    <dt>Stellar public key</dt>
                    <dd><code>{signerAddress}</code></dd>
                  </div>
                )}
              </dl>
              <div className="account-overview-actions">
                <button
                  className="account-overview-refresh"
                  type="button"
                  onClick={() => void refreshBalance()}
                  disabled={balanceLoading}
                >
                  {balanceLoading ? 'Refreshing…' : 'Refresh balances'}
                </button>
                <a className="account-explorer-link" href={accountUrl} target="_blank" rel="noreferrer">
                  View smart account <span aria-hidden="true">↗</span>
                </a>
                {stellarAccountUrl && (
                  <a className="account-explorer-link" href={stellarAccountUrl} target="_blank" rel="noreferrer">
                    View Stellar account <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            </section>

            {incomingFamilyCount > 0 && (
              <button
                className="family-incoming-banner"
                type="button"
                onClick={() => navigateTo('profile')}
              >
                <span className="family-incoming-count">{incomingFamilyCount}</span>
                <span>
                  <strong>{incomingFamilyCount === 1 ? 'A family request is waiting' : `${incomingFamilyCount} family requests are waiting`}</strong>
                  <small>Open your profile to review and respond.</small>
                </span>
                <span className="family-incoming-arrow" aria-hidden="true">→</span>
              </button>
            )}

            {wallet.action === 'created' && (
              <section className="funding-banner" aria-live="polite">
                <div>
                  <h2>{fundingError ? 'Smart account needs funding' : 'Smart account funded'}</h2>
                  <p>
                    {fundingError
                      ? `The account was created, but its initial 100 XLM Testnet funding failed: ${fundingError}`
                      : '100 XLM in Testnet funds were transferred from the Friendbot-funded signer.'}
                  </p>
                </div>
                {fundingError ? (
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleRetryFunding()}
                    disabled={fundingLoading}
                  >
                    {fundingLoading ? 'Funding…' : 'Retry funding'}
                  </button>
                ) : fundingTransactionHash ? (
                  <a
                    className="recovery-download"
                    href={`https://stellar.expert/explorer/testnet/tx/${fundingTransactionHash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View funding
                  </a>
                ) : null}
              </section>
            )}

            {wallet.action === 'created' && wallet.recoverySecret && wallet.signerAddress && (
              <section className="recovery-banner" aria-labelledby="recovery-details-title">
                <div className="recovery-banner-icon" aria-hidden="true">!</div>
                <div>
                  <h2 id="recovery-details-title">Save your complete recovery details</h2>
                  <p>
                    Keep this file private. It contains the recovery key and account address needed
                    to restore access to this Testnet wallet.
                  </p>
                </div>
                <button
                  className="recovery-download"
                  type="button"
                  onClick={() => downloadRecoveryDetails(wallet)}
                >
                  Download recovery file
                </button>
              </section>
            )}
          </div>
        )}

        {view === 'activity' && (
          <section className="page-section" aria-labelledby="activity-title">
            <div className="page-heading">
              <p className="bank-kicker">Your account</p>
              <h1 id="activity-title">Activity</h1>
              <p className="bank-subtitle">Wallet activity recorded on Stellar Testnet.</p>
            </div>
            {wallet.transactionHash ? (
              <>
                <article className="activity-row">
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
                </article>
                {fundingTransactionHash && (
                  <article className="activity-row">
                    <span className="activity-mark" aria-hidden="true">✓</span>
                    <div>
                      <strong>Smart account funded</strong>
                      <span>100 XLM transferred from the Testnet signer</span>
                    </div>
                    <a
                      href={`https://stellar.expert/explorer/testnet/tx/${fundingTransactionHash}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View
                    </a>
                  </article>
                )}
              </>
            ) : (
              <p className="empty-state">
                No wallet activity is available for this session yet. Payment history is not
                implemented.
              </p>
            )}
          </section>
        )}

        {view === 'profile' && (
          <section className="page-section profile-page" aria-labelledby="profile-title">
            <div className="page-heading">
              <p className="bank-kicker">Your details</p>
              <h1 id="profile-title">Profile setup</h1>
              <p className="bank-subtitle">Add the details you want to use in your FamPay circle.</p>
            </div>

            <form className="bank-panel profile-form" onSubmit={(event) => void handleProfileSave(event)}>
              <div className="profile-photo-placeholder" aria-hidden="true">{avatarLetter}</div>
              <p className="profile-photo-note">Profile photo upload is coming soon.</p>
              <p className="profile-privacy-note">
                When configured, the profile backend encrypts phone and email before storage. Your
                recovery key is never sent to or stored by FamPay.
              </p>
              <label htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                autoComplete="name"
                maxLength={80}
                required
                value={profile.displayName}
                onChange={(event) => setProfile({ ...profile, displayName: event.target.value })}
                disabled={!profileReady || profileSaving}
              />
              <label htmlFor="profile-phone">Phone number</label>
              <input
                id="profile-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+1 555 123 4567"
                value={profile.phone}
                onChange={(event) => setProfile({ ...profile, phone: event.target.value })}
                disabled={!profileReady || profileSaving}
              />
              <label htmlFor="profile-email">Email</label>
              <input
                id="profile-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={profile.email}
                onChange={(event) => setProfile({ ...profile, email: event.target.value })}
                disabled={!profileReady || profileSaving}
              />
              {profileMessage && <p className="success-note" role="status">{profileMessage}</p>}
              <button
                className="button button-primary"
                type="submit"
                disabled={!profileReady || profileSaving}
              >
                {profileSaving ? 'Saving profile…' : 'Save profile'}
              </button>
              {!profileReady && (
                <p className="recovery-note">
                  Profile services need the Vercel and Neon setup before this form can be saved.
                </p>
              )}
            </form>

            <section className="bank-panel theme-panel" aria-labelledby="theme-title">
              <div>
                <p className="bank-kicker">Appearance</p>
                <h2 id="theme-title">Theme</h2>
                <p>Choose light, dark, or follow your device setting.</p>
              </div>
              <label className="theme-select-label" htmlFor="theme-select">Theme preference</label>
              <select
                id="theme-select"
                value={theme}
                onChange={(event) => {
                  if (isThemePreference(event.target.value)) {
                    onThemeChange(event.target.value)
                  }
                }}
              >
                <option value="system">System default</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </section>

            <section className="bank-panel family-panel" aria-labelledby="family-title">
              <div className="bank-panel-heading">
                <div>
                  <p className="bank-kicker">Family circle</p>
                  <h2 id="family-title">Add a family member</h2>
                </div>
                {familyLoading && <span className="family-loading">Updating…</span>}
                {!familyLoading && profileReady && (
                  <button
                    className="family-refresh"
                    type="button"
                    onClick={() => void refreshFamilyData()}
                  >
                    Refresh requests
                  </button>
                )}
              </div>
              <p className="recovery-note">
                Search for someone who already has a FamPay profile. They must accept your request
                before they join your circle.
              </p>
              <form className="family-search" onSubmit={(event) => void handleFamilySearch(event)}>
                <label htmlFor="family-search-name">Name</label>
                <div className="family-search-row">
                  <input
                    id="family-search-name"
                    type="search"
                    minLength={2}
                    maxLength={60}
                    placeholder="Search FamPay members"
                    value={searchName}
                    onChange={(event) => {
                      setSearchName(event.target.value)
                      setHasSearched(false)
                      setSearchResults([])
                    }}
                    disabled={!profileReady || searching}
                  />
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={!profileReady || searching || searchName.trim().length < 2}
                  >
                    {searching ? 'Searching…' : 'Search'}
                  </button>
                </div>
              </form>
              {searchResults.length > 0 && (
                <ul className="family-list search-results">
                  {searchResults.map((member) => (
                    <li key={member.walletId} className="family-list-item">
                      <span className="family-avatar" aria-hidden="true">
                        {member.displayName.charAt(0).toUpperCase()}
                      </span>
                      <span className="family-member-details">
                        <strong>{member.displayName}</strong>
                        <small>{shortAddress(member.walletId)}</small>
                      </span>
                      <button
                        className="button button-secondary family-request-button"
                        type="button"
                        onClick={() => void handleSendFamilyRequest(member)}
                        disabled={activeFamilyRequest !== null}
                      >
                        {activeFamilyRequest === member.walletId ? 'Sending…' : 'Request'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {searchResults.length === 0 && hasSearched && !searching && (
                <p className="recovery-note">No matching FamPay profiles found.</p>
              )}

              {familyError && <p className="error-note" role="alert">{familyError}</p>}

              <div className="family-groups">
                <div>
                  <h3>Requests for you</h3>
                  {familyData.incoming.length === 0 ? (
                    <p className="empty-state compact">No incoming requests.</p>
                  ) : (
                    <ul className="family-list">
                      {familyData.incoming.map((request) => (
                        <li key={request.id} className="family-list-item">
                          <span className="family-avatar" aria-hidden="true">
                            {request.displayName.charAt(0).toUpperCase()}
                          </span>
                          <span className="family-member-details">
                            <strong>{request.displayName}</strong>
                            <small>{shortAddress(request.walletId)}</small>
                          </span>
                          <div className="family-response-actions">
                            <button
                              className="button button-primary"
                              type="button"
                              onClick={() => void handleFamilyResponse(request.id, 'accepted')}
                              disabled={activeFamilyRequest !== null}
                            >
                              Accept
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => void handleFamilyResponse(request.id, 'declined')}
                              disabled={activeFamilyRequest !== null}
                            >
                              Decline
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3>Sent requests</h3>
                  {familyData.outgoing.length === 0 ? (
                    <p className="empty-state compact">No pending requests sent.</p>
                  ) : (
                    <ul className="family-list">
                      {familyData.outgoing.map((request) => (
                        <li key={request.id} className="family-list-item">
                          <span className="family-avatar" aria-hidden="true">
                            {request.displayName.charAt(0).toUpperCase()}
                          </span>
                          <span className="family-member-details">
                            <strong>{request.displayName}</strong>
                            <small>Waiting for their response</small>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3>Your family</h3>
                  {familyData.family.length === 0 ? (
                    <p className="empty-state compact">Accepted family members will appear here.</p>
                  ) : (
                    <ul className="family-list">
                      {familyData.family.map((member) => (
                        <li key={member.walletId} className="family-list-item">
                          <span className="family-avatar" aria-hidden="true">
                            {member.displayName.charAt(0).toUpperCase()}
                          </span>
                          <span className="family-member-details">
                            <strong>{member.displayName}</strong>
                            <small>{shortAddress(member.walletId)}</small>
                          </span>
                          <span className="account-status">Connected</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </section>
        )}

        {view === 'payments' && (
          <section className="page-section" aria-labelledby="payments-title">
            <div className="page-heading">
              <p className="bank-kicker">Stellar Testnet</p>
              <h1 id="payments-title">Payments</h1>
              <p className="bank-subtitle">Choose what you want to do with your Testnet XLM.</p>
            </div>
            <div className="payments-choice-grid">
              <button
                className="bank-panel payment-choice"
                type="button"
                onClick={() => navigateTo('send')}
              >
                <span className="payment-empty-icon" aria-hidden="true">↑</span>
                <span className="payment-choice-title">Send XLM</span>
                <span>Transfer Testnet XLM to a Stellar account or smart account.</span>
              </button>
              <button
                className="bank-panel payment-choice"
                type="button"
                onClick={() => navigateTo('receive')}
              >
                <span className="payment-empty-icon" aria-hidden="true">↓</span>
                <span className="payment-choice-title">Receive XLM</span>
                <span>Share your smart-account address with a Testnet sender.</span>
              </button>
            </div>
          </section>
        )}

        {view === 'send' && (
          <section className="page-section" aria-labelledby="send-title">
            <div className="page-heading">
              <p className="bank-kicker">Stellar Testnet</p>
              <h1 id="send-title">Send XLM</h1>
              <p className="bank-subtitle">
                Send Testnet XLM from your smart account. Review the recipient and amount before
                submitting.
              </p>
            </div>
            <form className="bank-panel profile-form transfer-form" onSubmit={(event) => void handleSendXlm(event)}>
              <label htmlFor="send-recipient-type">Recipient address type</label>
              <select
                id="send-recipient-type"
                value={sendRecipientType}
                onChange={(event) => {
                  setSendRecipientType(
                    event.target.value === 'stellar-public-key'
                      ? 'stellar-public-key'
                      : 'smart-account-address',
                  )
                  setSendError(null)
                }}
                disabled={sendLoading}
              >
                <option value="smart-account-address">FamPay smart-account address (C...)</option>
                <option value="stellar-public-key">Stellar public key (G...)</option>
              </select>
              <label htmlFor="send-recipient">
                {sendRecipientType === 'stellar-public-key' ? 'Recipient Stellar public key' : 'Recipient smart-account address'}
              </label>
              <input
                id="send-recipient"
                type="text"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={sendRecipientType === 'stellar-public-key' ? 'G...' : 'C...'}
                value={sendRecipient}
                onChange={(event) => setSendRecipient(event.target.value)}
                disabled={sendLoading}
                required
              />
              <p className="recovery-note">
                {sendRecipientType === 'smart-account-address'
                  ? 'Sends to the recipient’s FamPay smart account and appears in their FamPay balance.'
                  : 'Sends to the recipient’s classic Stellar account and appears in their separate Stellar public-key balance. Ask for their public key only, never their secret key.'}
              </p>
              <label htmlFor="send-amount">Amount (XLM)</label>
              <input
                id="send-amount"
                type="number"
                inputMode="decimal"
                min="0.0000001"
                step="0.0000001"
                placeholder="0.0000000"
                value={sendAmount}
                onChange={(event) => setSendAmount(event.target.value)}
                disabled={sendLoading}
                required
              />
              {sendError && <p className="error-note" role="alert">{sendError}</p>}
              {sendSuccess && <p className="success-note" role="status">{sendSuccess}</p>}
              {sendTransactionHash && (
                <a
                  className="account-explorer-link"
                  href={`https://stellar.expert/explorer/testnet/tx/${sendTransactionHash}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View confirmed transaction <span aria-hidden="true">↗</span>
                </a>
              )}
              <button
                className="button button-primary"
                type="submit"
                disabled={sendLoading || !sendRecipient.trim() || !sendAmount}
              >
                {sendLoading ? 'Sending and confirming…' : 'Send XLM'}
              </button>
            </form>
          </section>
        )}

        {view === 'receive' && (
          <section className="page-section" aria-labelledby="receive-title">
            <div className="page-heading">
              <p className="bank-kicker">Stellar Testnet</p>
              <h1 id="receive-title">Receive XLM</h1>
              <p className="bank-subtitle">
                Share either address below. FamPay shows each balance separately.
              </p>
            </div>
            <section className="bank-panel receive-panel" aria-labelledby="receive-address-title">
              <div className="receive-address-list">
                <article className="receive-address-card">
                  <h2 id="receive-address-title">FamPay smart-account address (C...)</h2>
                  <p>Share this to receive XLM directly into the balance shown in FamPay.</p>
                  <code className="receive-address-value">{wallet.contractId}</code>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleCopyReceiveAddress(wallet.contractId, 'Smart-account address')}
                  >
                    Copy smart-account address
                  </button>
                </article>
                {signerAddress ? (
                  <article className="receive-address-card">
                    <h2>Stellar public key (G...)</h2>
                    <p>
                        Share this for a classic Stellar account transfer. Its XLM balance is shown
                        separately from your FamPay smart-account balance on Home.
                    </p>
                    <code className="receive-address-value">{signerAddress}</code>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => void handleCopyReceiveAddress(signerAddress, 'Stellar public key')}
                    >
                      Copy Stellar public key
                    </button>
                  </article>
                ) : (
                  <p className="error-note" role="alert">
                    Your Stellar public key is unavailable. Sign in again with your recovery key to load it.
                  </p>
                )}
              </div>
              {receiveMessage && <p className="success-note" role="status">{receiveMessage}</p>}
              <p className="recovery-note">
                These are public receive addresses. Never share your recovery secret, which starts
                with S. Home refreshes both balances automatically and also has a manual refresh button.
              </p>
            </section>
          </section>
        )}

        <footer className="bank-footer">
          <span>FamPay · Stellar Testnet</span>
          {wallet.transactionHash && (
            <a
              href={`https://stellar.expert/explorer/testnet/tx/${wallet.transactionHash}`}
              target="_blank"
              rel="noreferrer"
            >
              View account creation transaction
            </a>
          )}
        </footer>
      </main>
    </div>
  )
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-5)}`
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
