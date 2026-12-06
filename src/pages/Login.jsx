import { Eye, EyeOff, Kanban } from 'lucide-react'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  clearAuthError,
  loginUser,
  selectAuthState,
  selectAuthStatus,
  selectRememberedEmail,
} from '../features/auth/authSlice.js'
import { acceptWorkspaceInvite } from '../features/workspaces/workspaceSlice.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const rememberedEmail = useSelector(selectRememberedEmail)
  const status = useSelector(selectAuthStatus)
  const authError = useSelector((state) => selectAuthState(state).error)
  const [email, setEmail] = useState(rememberedEmail)
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail))
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const isSubmitting = status === 'loading'

  async function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = {}
    const normalizedEmail = email.trim().toLowerCase()

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (!password) {
      nextErrors.password = 'Enter your password.'
    }

    setErrors(nextErrors)
    setSubmitError('')
    if (Object.keys(nextErrors).length) return

    try {
      await dispatch(
        loginUser({ email: normalizedEmail, password, rememberMe }),
      ).unwrap()
      const invitationToken = new URLSearchParams(location.search).get('invite')
      if (invitationToken) {
        await dispatch(acceptWorkspaceInvite(invitationToken)).unwrap()
      }
      navigate(location.state?.from?.pathname ?? '/', { replace: true })
    } catch (error) {
      setSubmitError(
        typeof error === 'string'
          ? error
          : 'Unable to sign in. Please try again.',
      )
    }
  }

  return (
    <main className="auth-page">
      <section aria-labelledby="login-heading" className="auth-card">
        <Link aria-label="Kanban Task Manager home" className="auth-brand" to="/">
          <span className="auth-brand-mark">
            <Kanban aria-hidden="true" size={19} />
          </span>
          <span>Kanban Task Manager</span>
        </Link>

        <div className="auth-heading">
          <p className="eyebrow">Welcome back</p>
          <h1 id="login-heading">Sign in to your workspace</h1>
          <p>Enter your account details to continue to Kanban Task Manager.</p>
        </div>

        <form className="auth-form" noValidate onSubmit={handleSubmit}>
          <label>
            Email
            <input
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              aria-invalid={Boolean(errors.email)}
              autoComplete="email"
              autoFocus
              onChange={(event) => {
                setEmail(event.target.value)
                dispatch(clearAuthError())
                setErrors((current) => ({ ...current, email: '' }))
              }}
              placeholder="you@example.com"
              type="email"
              value={email}
            />
            {errors.email && (
              <span className="auth-field-error" id="login-email-error">
                {errors.email}
              </span>
            )}
          </label>

          <label>
            Password
            <span className="auth-password-field">
              <input
                aria-describedby={
                  errors.password ? 'login-password-error' : undefined
                }
                aria-invalid={Boolean(errors.password)}
                autoComplete="current-password"
                onChange={(event) => {
                  setPassword(event.target.value)
                  dispatch(clearAuthError())
                  setErrors((current) => ({ ...current, password: '' }))
                }}
                placeholder="Enter your password"
                type={showPassword ? 'text' : 'password'}
                value={password}
              />
              <button
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="auth-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                type="button"
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" size={17} />
                ) : (
                  <Eye aria-hidden="true" size={17} />
                )}
              </button>
            </span>
            {errors.password && (
              <span className="auth-field-error" id="login-password-error">
                {errors.password}
              </span>
            )}
          </label>

          <label className="auth-remember-option">
            <input
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              type="checkbox"
            />
            <span>Remember me</span>
          </label>

          {(submitError || authError) && (
            <p className="auth-submit-error" role="alert">
              {submitError || authError}
            </p>
          )}

          <button
            className="auth-submit-button"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch-prompt">
          New to Kanban Task Manager? <Link to="/register">Create an account</Link>
        </p>

        <p className="auth-demo-disclaimer">
          Your account is verified by the Kanban API. Use a unique password for
          this application.
        </p>
      </section>
    </main>
  )
}
