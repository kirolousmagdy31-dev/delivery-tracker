import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CircleCheck, LoaderCircle } from 'lucide-react'
import AuthShell from '../components/AuthShell.jsx'
import ErrorSummary from '../components/ErrorSummary.jsx'
import Field from '../components/Field.jsx'
import PasswordField, { PasswordRules } from '../components/PasswordField.jsx'
import SenderLabel from '../components/SenderLabel.jsx'
import { register } from '../api/auth.js'
import { validateRegistration } from '../utils/validation.js'
import '../styles/auth.css'

const EMPTY = { name: '', email: '', phone: '', password: '', confirm: '' }
const FIELD_ORDER = ['name', 'email', 'phone', 'password', 'confirm']
const FIELD_LABELS = {
  name: 'Name',
  email: 'Email',
  phone: 'Mobile number',
  password: 'Password',
  confirm: 'Confirm password',
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState(EMPTY)
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [status, setStatus] = useState('idle') // idle | submitting | success
  const [serverErrors, setServerErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [createdUser, setCreatedUser] = useState(null)
  const [summaryFocus, setSummaryFocus] = useState(0)
  const summaryRef = useRef(null)
  const successRef = useRef(null)

  const clientErrors = validateRegistration(values)
  const visibleErrors = {}
  for (const field of FIELD_ORDER) {
    const message = serverErrors[field] || ((touched[field] || submitted) && clientErrors[field])
    if (message) visibleErrors[field] = message
  }
  const summaryItems = submitted ? FIELD_ORDER.filter((f) => visibleErrors[f]) : []
  const showSummary = summaryItems.length > 0 || Boolean(formError)

  useEffect(() => {
    if (summaryFocus) summaryRef.current?.focus()
  }, [summaryFocus])

  useEffect(() => {
    if (status === 'success') successRef.current?.focus()
  }, [status])

  function handleChange(event) {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    if (serverErrors[name]) setServerErrors((prev) => ({ ...prev, [name]: '' }))
    if (formError) setFormError('')
  }

  function handleBlur(event) {
    const { name, value } = event.target
    if (value !== '') setTouched((prev) => ({ ...prev, [name]: true }))
  }

  async function submit() {
    setSubmitted(true)
    setFormError('')

    if (FIELD_ORDER.some((f) => clientErrors[f])) {
      setSummaryFocus((n) => n + 1)
      return
    }

    setStatus('submitting')
    try {
      const { user } = await register(values)
      setCreatedUser(user)
      setStatus('success')
    } catch (error) {
      setStatus('idle')
      if (error?.field && FIELD_ORDER.includes(error.field)) {
        setServerErrors({ [error.field]: error.message })
      } else {
        setFormError(error?.message || 'Something went wrong. Please try again.')
      }
      setSummaryFocus((n) => n + 1)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (status !== 'submitting') submit()
  }

  function startOver() {
    setValues(EMPTY)
    setTouched({})
    setSubmitted(false)
    setServerErrors({})
    setFormError('')
    setCreatedUser(null)
    setStatus('idle')
  }

  const fieldProps = (name) => ({
    id: name,
    value: values[name],
    onChange: handleChange,
    onBlur: handleBlur,
    error: visibleErrors[name],
    disabled: status === 'submitting',
  })

  return (
    <AuthShell
      aside={
        <>
          <span className="auth-topbar-lead">Already have an account? </span>
          <Link to="/login">Log in</Link>
        </>
      }
    >
      <div className="auth-grid">
        <section className="auth-panel" aria-labelledby="register-title">
          {status === 'success' ? (
            <div className="auth-success" ref={successRef} tabIndex={-1} aria-live="polite">
              <CircleCheck size={28} className="auth-success-icon" aria-hidden="true" />
              <h1 id="register-title">Account created</h1>
              <p className="auth-lead">
                Welcome to Shipr, {createdUser?.name}. Log in with <strong>{createdUser?.email}</strong> to
                book your first pickup.
              </p>
              <div className="auth-success-actions">
                <button type="button" className="btn btn-primary" onClick={() => navigate('/login', { state: { email: createdUser?.email } })}
                >
                  Continue to log in
                </button>
                <button type="button" className="btn btn-secondary" onClick={startOver}>
                  Register another account
                </button>
              </div>
            </div>
          ) : (
            <>
              <h1 id="register-title">Create your Shipr account</h1>
              <p className="auth-lead">
                Hand a parcel to a courier with the delivery fee and your customer’s address. We take it from there.
              </p>

              {showSummary && (
                <ErrorSummary
                  ref={summaryRef}
                  title={formError ? "We couldn't create your account" : 'Check these fields'}
                  message={formError}
                  onRetry={submit}
                  items={summaryItems.map((field) => ({
                    field,
                    label: FIELD_LABELS[field],
                    message: visibleErrors[field],
                  }))}
                />
              )}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <Field
                  {...fieldProps('name')}
                  label="Name"
                  hint="Your name or your shop’s name, as customers know it."
                  autoComplete="name"
                />
                <Field {...fieldProps('email')} label="Email" type="email" autoComplete="email" inputMode="email" />
                <Field
                  {...fieldProps('phone')}
                  label="Mobile number"
                  hint="Couriers call this number to arrange pickups."
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                />
                <div className="register-pair">
                  <PasswordField
                    {...fieldProps('password')}
                    label="Password"
                    autoComplete="new-password"
                    describedBy="password-rules"
                  />
                  <PasswordRules id="password-rules" value={values.password} />
                  <PasswordField {...fieldProps('confirm')} label="Confirm password" autoComplete="new-password" />
                </div>

                <button type="submit" className="btn btn-primary auth-submit" disabled={status === 'submitting'}>
                  {status === 'submitting' ? (
                    <>
                      <LoaderCircle size={16} className="spin" aria-hidden="true" />
                      Creating account…
                    </>
                  ) : (
                    'Create account'
                  )}
                </button>
              </form>
            </>
          )}
        </section>

        <aside className="auth-aside" aria-labelledby="label-title">
          <h2 id="label-title">Your sender label</h2>
          <p className="auth-aside-lead">Every parcel you hand over carries this label.</p>
          <SenderLabel name={values.name} phone={values.phone} email={values.email} />
          <dl className="register-facts">
            <div>
              <dt>Pickup</dt>
              <dd>A courier collects from your door</dd>
            </div>
            <div>
              <dt>Tracking</dt>
              <dd>Picked up, in transit, delivered</dd>
            </div>
            <div>
              <dt>Cancelling</dt>
              <dd>Free while the order is pending</dd>
            </div>
          </dl>
        </aside>
      </div>
    </AuthShell>
  )
}
