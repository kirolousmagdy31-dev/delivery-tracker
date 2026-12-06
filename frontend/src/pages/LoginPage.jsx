import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import AuthShell from '../components/AuthShell.jsx'
import ErrorSummary from '../components/ErrorSummary.jsx'
import Field from '../components/Field.jsx'
import PasswordField from '../components/PasswordField.jsx'
import ParcelJourney from '../components/ParcelJourney.jsx'
import useAuth from '../context/useAuth.js'
import { validateLogin } from '../utils/validation.js'
import { homeFor } from '../utils/roles.js'
import '../styles/auth.css'

const FIELD_ORDER = ['email', 'password']
const FIELD_LABELS = { email: 'Email', password: 'Password' }

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState({ email: location.state?.email ?? '', password: '' })
  const [remember, setRemember] = useState(false)
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null) // { title, message, retry }
  const [summaryFocus, setSummaryFocus] = useState(0)
  const summaryRef = useRef(null)
  const passwordRef = useRef(null)

  const clientErrors = validateLogin(values)
  const visibleErrors = {}
  for (const field of FIELD_ORDER) {
    if ((touched[field] || submitted) && clientErrors[field]) visibleErrors[field] = clientErrors[field]
  }
  const summaryItems = submitted ? FIELD_ORDER.filter((f) => visibleErrors[f]) : []

  useEffect(() => {
    if (summaryFocus) summaryRef.current?.focus()
  }, [summaryFocus])

  useEffect(() => {
    if (location.state?.email) passwordRef.current?.focus()
  }, [location.state])

  function handleChange(event) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    if (formError) setFormError(null)
  }

  function handleBlur(event) {
    const { name, value } = event.target
    if (value !== '') setTouched((prev) => ({ ...prev, [name]: true }))
  }

  async function submit() {
    setSubmitted(true)
    setFormError(null)

    if (FIELD_ORDER.some((f) => clientErrors[f])) {
      setSummaryFocus((n) => n + 1)
      return
    }

    setSubmitting(true)
    try {
      const user = await login(values, { remember })
      navigate(location.state?.from ?? homeFor(user.role), { replace: true })
    } catch (error) {
      setSubmitting(false)
      if (error?.status === 401) {
        setFormError({ title: "Couldn't log you in", message: error.message, retry: false })
        setValues((prev) => ({ ...prev, password: '' }))
      } else {
        setFormError({
          title: "Couldn't log you in",
          message: error?.message || 'Something went wrong. Please try again.',
          retry: true,
        })
      }
      setSummaryFocus((n) => n + 1)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!submitting) submit()
  }

  const fieldProps = (name) => ({
    id: name,
    value: values[name],
    onChange: handleChange,
    onBlur: handleBlur,
    error: visibleErrors[name],
    disabled: submitting,
  })

  return (
    <AuthShell
      center
      aside={
        <>
          <span className="auth-topbar-lead">New to Shipr? </span>
          <Link to="/register">Create an account</Link>
        </>
      }
    >
      <div className="auth-grid">
        <section className="auth-panel" aria-labelledby="login-title">
          <h1 id="login-title">Log in to Shipr</h1>
          <p className="auth-lead">Track your parcels and book new pickups.</p>

          {(formError || summaryItems.length > 0) && (
            <ErrorSummary
              ref={summaryRef}
              title={formError ? formError.title : 'Check these fields'}
              message={formError?.message}
              onRetry={formError?.retry ? submit : undefined}
              items={summaryItems.map((field) => ({
                field,
                label: FIELD_LABELS[field],
                message: visibleErrors[field],
              }))}
            />
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <Field {...fieldProps('email')} label="Email" type="email" autoComplete="email" inputMode="email" />
            <PasswordField
              {...fieldProps('password')}
              inputRef={passwordRef}
              label="Password"
              autoComplete="current-password"
            />

            <label className="checkbox">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                disabled={submitting}
              />
              Keep me logged in on this device
            </label>

            <button type="submit" className="btn btn-primary auth-submit" disabled={submitting}>
              {submitting ? (
                <>
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  Logging in…
                </>
              ) : (
                'Log in'
              )}
            </button>
          </form>
        </section>

        <aside className="auth-aside" aria-labelledby="journey-title">
          <h2 id="journey-title">Every parcel, step by step</h2>
          <p className="auth-aside-lead">Your orders move through four statuses. You see each one as it happens.</p>
          <ParcelJourney />
        </aside>
      </div>
    </AuthShell>
  )
}
