import './App.css'

const appName = import.meta.env.VITE_APP_NAME || 'FamPay'

function App() {
  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label={`${appName} home`}>
          <span className="brand-mark" aria-hidden="true">
            f
          </span>
          <span>{appName}</span>
        </a>
        <span className="network-label">Stellar testnet · preview</span>
      </header>

      <section className="welcome-card" aria-labelledby="welcome-title">
        <p className="eyebrow">A family wallet in the making</p>
        <h1 id="welcome-title">Money support, with family guardrails.</h1>
        <p className="welcome-copy">
          FamPay is an early project preview for families sharing money across
          borders. We’re starting with a simple welcome screen.
        </p>
        <div className="status-note" role="status">
          <span className="status-dot" aria-hidden="true" />
          Phase 1 scaffold — wallet features are not connected yet
        </div>
      </section>

      <footer className="site-footer">
        A hackathon project preview. No funds or accounts are connected.
      </footer>
    </main>
  )
}

export default App
