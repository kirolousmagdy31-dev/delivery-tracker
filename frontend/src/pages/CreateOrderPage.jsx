import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CircleCheck, LoaderCircle } from 'lucide-react'
import AppShell from '../components/AppShell.jsx'
import ChoiceGroup from '../components/ChoiceGroup.jsx'
import ErrorSummary from '../components/ErrorSummary.jsx'
import Field from '../components/Field.jsx'
import Waybill from '../components/Waybill.jsx'
import useAuth from '../context/useAuth.js'
import { createOrder } from '../api/orders.js'
import { validateOrder } from '../utils/orderValidation.js'
import { DELIVERY_WINDOWS, WEIGHT_BANDS, deliveryDates, formatDeliveryDate, formatMoney } from '../utils/orderOptions.js'
import { orderLabel } from '../utils/format.js'
import '../styles/auth.css'
import '../styles/orders.css'

const FIELDS = [
  ['pickupAddress', 'Pickup address'],
  ['dropoffName', 'Customer name'],
  ['dropoffPhone', 'Customer mobile'],
  ['dropoffAddress', 'Drop-off address'],
  ['description', 'What’s inside'],
  ['weight', 'Weight'],
  ['collect', 'Amount to collect'],
  ['deliveryDate', 'Delivery day'],
  ['deliveryWindow', 'Delivery time'],
]
const FIELD_ORDER = FIELDS.map(([field]) => field)
const FIELD_LABELS = Object.fromEntries(FIELDS)

const EMPTY_ORDER = {
  pickupAddress: '',
  dropoffName: '',
  dropoffPhone: '',
  dropoffAddress: '',
  description: '',
  weight: '',
  collect: '',
  deliveryDate: '',
  deliveryWindow: '',
}

const FEE_HINT = WEIGHT_BANDS.map((b) => `${b.fee} EGP up to ${b.maxKg} kg`).join(' · ')

const pickupKey = (userId) => `shipr.lastPickup.${userId}`

function loadLastPickup(userId) {
  try {
    return JSON.parse(localStorage.getItem(pickupKey(userId)))
  } catch {
    return null
  }
}

function initialValues(userId) {
  const last = loadLastPickup(userId)
  return last?.address ? { ...EMPTY_ORDER, pickupAddress: last.address } : EMPTY_ORDER
}

export default function CreateOrderPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState(() => initialValues(user.id))
  const [pickupRemembered, setPickupRemembered] = useState(() => Boolean(loadLastPickup(user.id)?.address))
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [status, setStatus] = useState('idle') // idle | submitting | success
  const [serverErrors, setServerErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [createdOrder, setCreatedOrder] = useState(null)
  const [summaryFocus, setSummaryFocus] = useState(0)
  const summaryRef = useRef(null)
  const successRef = useRef(null)

  const dates = useMemo(() => deliveryDates(), [])
  const clientErrors = validateOrder(values)
  const visibleErrors = {}
  for (const field of FIELD_ORDER) {
    const message = serverErrors[field] || ((touched[field] || submitted) && clientErrors[field])
    if (message) visibleErrors[field] = message
  }
  const summaryItems = submitted ? FIELD_ORDER.filter((f) => visibleErrors[f]) : []

  useEffect(() => {
    if (summaryFocus) summaryRef.current?.focus()
  }, [summaryFocus])

  useEffect(() => {
    if (status === 'success') successRef.current?.focus()
  }, [status])

  function setField(name, value) {
    setValues((prev) => ({ ...prev, [name]: value }))
    if (serverErrors[name]) setServerErrors((prev) => ({ ...prev, [name]: '' }))
    if (formError) setFormError('')
    if (name === 'deliveryDate' || name === 'deliveryWindow') {
      setTouched((prev) => ({ ...prev, [name]: true }))
    }
  }

  function handleChange(event) {
    setField(event.target.name, event.target.value)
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
      const { order } = await createOrder(values)
      localStorage.setItem(pickupKey(user.id), JSON.stringify(order.pickup))
      setCreatedOrder(order)
      setStatus('success')
    } catch (error) {
      setStatus('idle')
      if (error?.status === 401) {
        logout()
        navigate('/login', { replace: true, state: { from: '/orders/new' } })
        return
      }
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

  function startAnother() {
    setValues(initialValues(user.id))
    setPickupRemembered(true)
    setTouched({})
    setSubmitted(false)
    setServerErrors({})
    setFormError('')
    setCreatedOrder(null)
    setStatus('idle')
    window.scrollTo(0, 0)
  }

  const busy = status === 'submitting'
  const fieldProps = (name) => ({
    id: name,
    value: values[name],
    onChange: handleChange,
    onBlur: handleBlur,
    error: visibleErrors[name],
    disabled: busy,
  })

  if (status === 'success' && createdOrder) {
    const slot = DELIVERY_WINDOWS.find((w) => w.id === createdOrder.delivery.window)
    return (
      <AppShell>
        <section className="auth-panel order-success" ref={successRef} tabIndex={-1} aria-labelledby="order-done">
          <CircleCheck size={28} className="auth-success-icon" aria-hidden="true" />
          <h1 id="order-done">Order {orderLabel(createdOrder.id)} created</h1>
          <p className="auth-lead">
            It’s pending until a courier is assigned. Have the parcel ready at {createdOrder.pickup.address}.
          </p>
          <dl className="order-success-facts">
            <div>
              <dt>Deliver to</dt>
              <dd>
                {createdOrder.dropoff.name}, {createdOrder.dropoff.address}
              </dd>
            </div>
            <div>
              <dt>When</dt>
              <dd>
                {formatDeliveryDate(createdOrder.delivery.date)}, {slot?.range}
              </dd>
            </div>
            <div>
              <dt>Pay the courier</dt>
              <dd className="waybill-figure">
                {formatMoney(createdOrder.deliveryFee)} <span className="waybill-unit">EGP</span>
              </dd>
            </div>
            <div>
              <dt>Collect from customer</dt>
              <dd className="waybill-figure">
                {createdOrder.collectAmount > 0 ? (
                  <>
                    {formatMoney(createdOrder.collectAmount)} <span className="waybill-unit">EGP</span>
                  </>
                ) : (
                  'Nothing'
                )}
              </dd>
            </div>
          </dl>
          <div className="auth-success-actions">
            <button type="button" className="btn btn-primary" onClick={startAnother}>
              Create another order
            </button>
            <Link to="/orders" className="btn btn-secondary">
              Go to my orders
            </Link>
          </div>
        </section>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <div className="order-title-row">
        <h1>New order</h1>
        <p className="auth-lead">Tell us where to collect the parcel, where it goes and when.</p>
      </div>

      {(formError || summaryItems.length > 0) && (
        <ErrorSummary
          ref={summaryRef}
          title={formError ? "We couldn't create the order" : 'Check these fields'}
          message={formError}
          onRetry={submit}
          items={summaryItems.map((field) => ({ field, label: FIELD_LABELS[field], message: visibleErrors[field] }))}
        />
      )}

      <div className="order-grid">
        <form id="create-order" className="order-form" onSubmit={handleSubmit} noValidate>
          <section className="order-section" aria-labelledby="pickup-title">
            <div className="order-section-head">
              <h2 id="pickup-title">Pickup</h2>
              <p>{pickupRemembered ? 'Filled in from your last order.' : 'Where the courier collects the parcel.'}</p>
            </div>
            <Field
              {...fieldProps('pickupAddress')}
              label="Address"
              autoComplete="street-address"
              placeholder="e.g. 12 Abbas El Akkad St, Building 4, Floor 2, Nasr City, Cairo"
            />
          </section>

          <section className="order-section" aria-labelledby="dropoff-title">
            <div className="order-section-head">
              <h2 id="dropoff-title">Drop-off</h2>
              <p>The courier calls your customer to arrange delivery.</p>
            </div>
            <div className="order-pair">
              <Field {...fieldProps('dropoffName')} label="Customer name" autoComplete="off" />
              <Field
                {...fieldProps('dropoffPhone')}
                label="Customer mobile"
                type="tel"
                inputMode="tel"
                autoComplete="off"
              />
            </div>
            <Field
              {...fieldProps('dropoffAddress')}
              label="Address"
              autoComplete="off"
              placeholder="e.g. 5 Mourad St, Apartment 7, Dokki, Giza"
            />
          </section>

          <section className="order-section" aria-labelledby="package-title">
            <div className="order-section-head">
              <h2 id="package-title">Package</h2>
              <p>The weight sets the delivery fee.</p>
            </div>
            <Field {...fieldProps('description')} label="What’s inside" placeholder="e.g. 2 cotton shirts, size M" />
            <div className="order-pair">
              <Field {...fieldProps('weight')} label="Weight (kg)" inputMode="decimal" hint={FEE_HINT} />
              <Field
                {...fieldProps('collect')}
                label="Collect from customer (EGP)"
                optional
                inputMode="decimal"
                hint="Cash the courier takes on delivery. Leave empty if paid."
              />
            </div>
          </section>

          <section className="order-section" aria-labelledby="time-title">
            <div className="order-section-head">
              <h2 id="time-title">Delivery time</h2>
              <p>From tomorrow, up to a week ahead.</p>
            </div>
            <ChoiceGroup
              name="deliveryDate"
              legend="Day"
              value={values.deliveryDate}
              onChange={setField}
              error={visibleErrors.deliveryDate}
              disabled={busy}
              columns={7}
              options={dates.map((d) => ({ id: d.id, title: d.weekday, detail: d.day }))}
            />
            <ChoiceGroup
              name="deliveryWindow"
              legend="Time"
              value={values.deliveryWindow}
              onChange={setField}
              error={visibleErrors.deliveryWindow}
              disabled={busy}
              columns={3}
              options={DELIVERY_WINDOWS.map((w) => ({ id: w.id, title: w.label, detail: w.range }))}
            />
          </section>
        </form>

        <aside className="order-aside" aria-labelledby="preview-title">
          <h2 id="preview-title">Order preview</h2>
          <Waybill values={values} sender={user} />
          <button type="submit" form="create-order" className="btn btn-primary order-submit" disabled={busy}>
            {busy ? (
              <>
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
                Creating order…
              </>
            ) : (
              'Create order'
            )}
          </button>
          <p className="order-aside-note">Free to cancel while the order is pending.</p>
        </aside>
      </div>
    </AppShell>
  )
}
