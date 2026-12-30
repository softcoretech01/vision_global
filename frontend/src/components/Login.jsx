import { useState } from 'react'
import { useStore } from '../store/useStore.jsx'
import { api } from '../api/index.js'

function HeroArt() {
  // Self-contained warm illustration (procurement / supply theme) — no external asset.
  return (
    <svg className="hero-svg" viewBox="0 0 640 820" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      {/* soft sun / glow */}
      <circle cx="540" cy="120" r="150" fill="rgba(255,255,255,.14)" />
      <circle cx="540" cy="120" r="95" fill="rgba(255,255,255,.12)" />
      {/* floating gears */}
      <g fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="6">
        <circle cx="120" cy="150" r="34" />
        <circle cx="120" cy="150" r="14" />
        <circle cx="200" cy="210" r="22" />
      </g>
      {/* dotted supply route + pins */}
      <path d="M60 470 C 180 400, 300 540, 460 450 S 640 470, 700 440" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="3" strokeDasharray="4 10" strokeLinecap="round" />
      <g fill="rgba(255,255,255,.85)">
        <circle cx="60" cy="470" r="7" /><circle cx="460" cy="450" r="7" />
      </g>
      {/* warehouse / factory skyline */}
      <g fill="rgba(0,0,0,.14)">
        <rect x="40" y="620" width="150" height="160" rx="6" />
        <polygon points="40,620 115,575 190,620" />
        <rect x="210" y="560" width="120" height="220" rx="6" />
        <rect x="245" y="500" width="18" height="70" />
        <rect x="280" y="500" width="18" height="70" />
        <rect x="350" y="650" width="140" height="130" rx="6" />
        <rect x="510" y="600" width="110" height="180" rx="6" />
      </g>
      {/* windows */}
      <g fill="rgba(255,255,255,.3)">
        <rect x="70" y="650" width="22" height="22" rx="3" /><rect x="110" y="650" width="22" height="22" rx="3" /><rect x="150" y="650" width="22" height="22" rx="3" />
        <rect x="70" y="695" width="22" height="22" rx="3" /><rect x="110" y="695" width="22" height="22" rx="3" /><rect x="150" y="695" width="22" height="22" rx="3" />
        <rect x="540" y="630" width="22" height="22" rx="3" /><rect x="580" y="630" width="22" height="22" rx="3" />
      </g>
      {/* delivery truck */}
      <g transform="translate(360,700)" fill="rgba(255,255,255,.9)">
        <rect x="0" y="0" width="70" height="46" rx="5" />
        <path d="M70 12 h26 l16 20 v14 h-42 z" />
        <circle cx="20" cy="52" r="10" fill="rgba(0,0,0,.35)" /><circle cx="92" cy="52" r="10" fill="rgba(0,0,0,.35)" />
        <circle cx="20" cy="52" r="4" /><circle cx="92" cy="52" r="4" />
      </g>
    </svg>
  )
}

export default function Login() {
  const { login } = useStore()
  const [u, setU] = useState('admin')
  const [p, setP] = useState('admin')
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  // Forgot password state: null | 'verify' | 'reset'
  const [mode, setMode] = useState(null)
  const [fpUser, setFpUser] = useState('')
  const [verifiedName, setVerifiedName] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    const ok = await login(u, p)
    if (!ok) setErr('Invalid credentials. Try admin / admin.')
  }

  const handleVerify = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    if (!fpUser.trim()) { setErr('Please enter your username or email.'); return }
    setBusy(true)
    try {
      const res = await api.verifyUser(fpUser.trim())
      setVerifiedName(res.name || fpUser.trim())
      setMode('reset')
    } catch (ex) {
      setErr(ex.message || 'Username not found.')
    } finally {
      setBusy(false)
    }
  }

  const handleReset = async (e) => {
    e.preventDefault()
    setErr('')
    setMsg('')
    if (newPw.length < 4) { setErr('Password must be at least 4 characters.'); return }
    if (newPw !== confirmPw) { setErr('Passwords do not match.'); return }
    setBusy(true)
    try {
      await api.resetPassword(fpUser.trim(), newPw, confirmPw)
      setU(fpUser.trim())
      setP('')
      setNewPw('')
      setConfirmPw('')
      setMode(null)
      setMsg('Password updated successfully. Please sign in with your new password.')
    } catch (ex) {
      setErr(ex.message || 'Could not update password.')
    } finally {
      setBusy(false)
    }
  }

  const closeForgot = () => {
    setMode(null)
    setErr('')
    setMsg('')
    setNewPw('')
    setConfirmPw('')
  }

  return (
    <div className="login-split">
      <div className="login-hero">
        <HeroArt />
        <div className="hero-top">
          <div style={{ display: 'inline-block', background: '#fff', padding: '10px 16px', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,.14)', marginBottom: 18 }}>
            <img
              src="/vision-global-logo.png"
              alt="Vision Global — Redefining Outsourcing"
              style={{ maxWidth: 210, height: 'auto', display: 'block' }}
            />
          </div>
          <h1>Proposal AI</h1>
          <p className="hero-tagline">
            One platform to automate your buyer-to-supplier procurement — from
            enquiry intake to AI matching, quotations, margin and approval.
          </p>
        </div>
      </div>

      <div className="login-panel">
        <div className="login-card">
          <div className="login-brand" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
            <img
              src="/vision-global-logo.png"
              alt="Vision Global — Redefining Outsourcing"
              style={{ maxWidth: 220, height: 'auto', display: 'block' }}
            />
            <div>
              <h1 style={{ margin: 0, fontSize: 22 }}>Proposal AI</h1>
              <p style={{ margin: '2px 0 0' }}>Proposal Automation Platform</p>
            </div>
          </div>

          {!mode && (
            <>
              <div className="login-welcome">Welcome back 👋</div>
              <p>Sign in to the procurement control tower</p>

              <form className="login-form" onSubmit={submit} autoComplete="off">
                <label>Username
                  <input value={u} onChange={(e) => { setU(e.target.value); setErr('') }} required />
                </label>
                <label>Password
                  <input type="password" value={p} onChange={(e) => { setP(e.target.value); setErr('') }} required />
                </label>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -4 }}>
                  <button
                    type="button"
                    onClick={() => { setFpUser(u); setErr(''); setMsg(''); setMode('verify') }}
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--brand-700)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
                  >
                    Forgot password?
                  </button>
                </div>
                {msg && <div style={{ background: 'var(--ok-050)', color: 'var(--ok-600)', border: '1px solid #bbf7d0', padding: '8px 10px', borderRadius: 8, fontSize: 12.5, fontWeight: 600 }}>{msg}</div>}
                {err && <div className="login-error">{err}</div>}
                <button type="submit" className="btn btn-primary btn-block">Sign In</button>
                <p className="login-hint">Demo login — <strong>admin</strong> / <strong>admin</strong></p>
              </form>
            </>
          )}

          {mode === 'verify' && (
            <>
              <div className="login-welcome">Forgot Password</div>
              <p>Enter your username or email to verify your account</p>

              <form className="login-form" onSubmit={handleVerify} autoComplete="off">
                <label>Username / Email
                  <input
                    value={fpUser}
                    onChange={(e) => { setFpUser(e.target.value); setErr('') }}
                    placeholder="e.g. admin or user@example.com"
                    required
                    autoFocus
                  />
                </label>
                {err && <div className="login-error">{err}</div>}
                <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                  {busy ? 'Checking…' : 'Verify Username'}
                </button>
                <button type="button" className="btn btn-outline btn-block" onClick={closeForgot}>
                  ← Back to Sign In
                </button>
              </form>
            </>
          )}

          {mode === 'reset' && (
            <>
              <div className="login-welcome">Set New Password</div>
              <p>Account verified for <strong>{verifiedName}</strong></p>

              <form className="login-form" onSubmit={handleReset} autoComplete="off">
                <label>New Password
                  <input
                    type="password"
                    value={newPw}
                    onChange={(e) => { setNewPw(e.target.value); setErr('') }}
                    placeholder="Enter new password"
                    required
                    autoFocus
                  />
                </label>
                <label>Confirm Password
                  <input
                    type="password"
                    value={confirmPw}
                    onChange={(e) => { setConfirmPw(e.target.value); setErr('') }}
                    placeholder="Re-enter new password"
                    required
                  />
                </label>
                {err && <div className="login-error">{err}</div>}
                <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                  {busy ? 'Updating…' : 'Update Password'}
                </button>
                <button type="button" className="btn btn-outline btn-block" onClick={closeForgot}>
                  ← Back to Sign In
                </button>
              </form>
            </>
          )}

          <div className="login-ai-note">
            <span className="ai-dot" /> AI-assisted intake · WhatsApp &amp; Email
          </div>
        </div>
      </div>
    </div>
  )
}
