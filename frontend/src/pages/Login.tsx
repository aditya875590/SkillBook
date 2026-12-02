import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { GoogleButton } from '../components/GoogleButton'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Alert } from '../components/ui/Alert'
import { login, apiErrorMessage } from '../services/auth'
import { authUrl, safeDestination } from '../services/navigation'

function Login() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const tutor = params.get('tutor')
  const destination = safeDestination(params.get('returnTo') ?? (tutor && /^[a-f0-9-]{36}$/i.test(tutor) ? `/tutors/${tutor}` : '/'))
  const [email, setEmail] = useState(() => {
    try { return localStorage.getItem('skillbook.rememberedEmail') || '' } catch { return '' }
  })
  const [remember, setRemember] = useState(() => {
    try { return !!localStorage.getItem('skillbook.rememberedEmail') } catch { return false }
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showRecovery, setShowRecovery] = useState(false)
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [googleRole,setGoogleRole] = useState<'STUDENT'|'TUTOR'>('STUDENT')
  const [formError, setFormError] = useState('')
  const [error, setError] = useState<{ email?: string; password?: string }>({})

  const validate = () => {
    const next: { email?: string; password?: string } = {}
    if (!email.trim()) {
      next.email = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address'
    }
    if (!password) {
      next.password = 'Password is required'
    }
    setError(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError('')
    if (!validate()) return

    setSubmitting(true)
    try {
      await login({ email: email.trim(), password })
      try {
        if (remember) localStorage.setItem('skillbook.rememberedEmail', email.trim())
        else localStorage.removeItem('skillbook.rememberedEmail')
      } catch { /* Sign-in still works when browser storage is restricted. */ }
      navigate(destination, { replace: true })
    } catch (err) {
      setFormError(
        apiErrorMessage(err, 'Unable to sign in. Please try again.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout variant="signin">
      <div className="signin-heading">
        <p className="signin-kicker">YOUR LEARNING JOURNEY CONTINUES</p>
        <h1 id="signin-heading">Welcome Back</h1>
        <p>
          Sign in to pick up where your curiosity left off.
        </p>
      </div>

      {formError && (
        <Alert type="error" onDismiss={() => setFormError('')}>
          {formError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="signin-form">
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          placeholder="you@example.com"
          error={error.email}
          required
        />

        <div className="signin-password">
          <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          placeholder="Enter your password"
          error={error.password}
          required
          />
          <button type="button" className="signin-password-toggle"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {showPassword && <path d="m3 3 18 18" />}
            </svg>
          </button>
        </div>

        <div className="signin-options">
          <label title="Remember your email address on this device">
            <input type="checkbox" checked={remember} onChange={(event) => {
              setRemember(event.target.checked)
              if (!event.target.checked) {
                try { localStorage.removeItem('skillbook.rememberedEmail') } catch { /* Storage is optional. */ }
              }
            }} aria-describedby="remember-hint" />
            Remember me
          </label>
          <span id="remember-hint" className="sr-only">Remember your email address on this device.</span>
          <button type="button" aria-expanded={showRecovery} aria-controls="signin-recovery"
            onClick={() => setShowRecovery(!showRecovery)}>Forgot password?</button>
        </div>
        {showRecovery && <p id="signin-recovery" className="signin-recovery" role="status">
          Password reset isn’t available yet. If your email belongs to a verified Google account, use Google below to sign in.
        </p>}

        <Button type="submit" loading={submitting} className="signin-submit w-full">
          {submitting ? 'Signing in…' : 'Sign In'}
        </Button>
      </form>
      <div className="signin-divider"><span>or continue with</span></div>
      <label className="text-sm">New Google account? Join as
        <select className="ml-2 rounded border p-2" value={googleRole} onChange={e=>setGoogleRole(e.target.value as 'STUDENT'|'TUTOR')}>
          <option value="STUDENT">Student</option><option value="TUTOR">Tutor</option>
        </select>
      </label>
      <GoogleButton role={googleRole} fullWidth done={() => navigate(destination,{replace:true})}/>
      <p className="m-0 text-center text-xs text-text-secondary">New or returning? Continue with Google—no SkillBook password needed.</p>
        <p className="signin-signup">
          New to SkillBook?{' '}
          <Link
            to={authUrl(destination, 'register')}
            className="font-semibold underline-offset-4 hover:underline"
          >
            Sign up
          </Link>
        </p>
    </AuthLayout>
  )
}

export default Login
