import { Eye, EyeOff, Kanban } from 'lucide-react'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { clearAuthError, registerUser, selectAuthState, selectAuthStatus } from '../features/auth/authSlice.js'
import { acceptWorkspaceInvite } from '../features/workspaces/workspaceSlice.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Register() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const status = useSelector(selectAuthStatus)
  const authError = useSelector((state) => selectAuthState(state).error)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const isSubmitting = status === 'loading'

  async function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = {}

    if (!name.trim()) nextErrors.name = 'Enter your full name.'
    if (!EMAIL_PATTERN.test(email.trim().toLowerCase())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (password.length < 10) {
      nextErrors.password = 'Use at least 10 characters.'
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Confirm your password.'
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.'
    }

    setErrors(nextErrors)
    setSubmitError('')
    if (Object.keys(nextErrors).length) return

    try {
      await dispatch(registerUser({ name, email, password })).unwrap()
      const invitationToken = new URLSearchParams(location.search).get('invite')
      if (invitationToken) {
        await dispatch(acceptWorkspaceInvite(invitationToken)).unwrap()
      }
      navigate('/', { replace: true })
    } catch (error) {
      setSubmitError(
        typeof error === 'string'
          ? error
          : 'Unable to create the account. Please try again.',
      )
    }
  }

  return (
    <main className="auth-page">
      <section aria-labelledby="register-heading" className="auth-card auth-card-register">
        <Link aria-label="Kanban Task Manager home" className="auth-brand" to="/">
          <span className="auth-brand-mark">
            <Kanban aria-hidden="true" size={19} />
          </span>
          <span>Kanban Task Manager</span>
        </Link>

        <div className="auth-heading">
          <p className="eyebrow">Get started</p>
          <h1 id="register-heading">Create your account</h1>
          <p>Set up a demo account to organize your team’s work.</p>
        </div>

        <form className="auth-form" noValidate onSubmit={handleSubmit}>
          <label>
            Full name
            <input
              aria-describedby={errors.name ? 'register-name-error' : undefined}
              aria-invalid={Boolean(errors.name)}
              autoComplete="name"
              autoFocus
              onChange={(event) => {
                setName(event.target.value)
                dispatch(clearAuthError())
                setErrors((current) => ({ ...current, name: '' }))
              }}
              placeholder="Your name"
              value={name}
            />
            {errors.name && (
              <span className="auth-field-error" id="register-name-error">
                {errors.name}
              </span>
            )}
          </label>

          <label>
            Email
            <input
              aria-describedby={errors.email ? 'register-email-error' : undefined}
              aria-invalid={Boolean(errors.email)}
              autoComplete="email"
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
              <span className="auth-field-error" id="register-email-error">
                {errors.email}
              </span>
            )}
          </label>

          <label>
            Password
            <span className="auth-password-field">
              <input
                aria-describedby={
                  errors.password ? 'register-password-error' : undefined
                }
                aria-invalid={Boolean(errors.password)}
                autoComplete="new-password"
                onChange={(event) => {
                  setPassword(event.target.value)
                  dispatch(clearAuthError())
                  setErrors((current) => ({
                    ...current,
                    password: '',
                    confirmPassword: '',
                  }))
                }}
                placeholder="At least 10 characters"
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
              <span className="auth-field-error" id="register-password-error">
                {errors.password}
              </span>
            )}
          </label>

          <label>
            Confirm password
            <input
              aria-describedby={
                errors.confirmPassword
                  ? 'register-confirm-password-error'
                  : undefined
              }
              aria-invalid={Boolean(errors.confirmPassword)}
              autoComplete="new-password"
              onChange={(event) => {
                setConfirmPassword(event.target.value)
                dispatch(clearAuthError())
                setErrors((current) => ({ ...current, confirmPassword: '' }))
              }}
              placeholder="Re-enter your password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
            />
            {errors.confirmPassword && (
              <span
                className="auth-field-error"
                id="register-confirm-password-error"
              >
                {errors.confirmPassword}
              </span>
            )}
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
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="auth-demo-disclaimer">
          Your password is securely hashed by the server before it is stored.
        </p>
        <p className="auth-switch-prompt">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  )
}
