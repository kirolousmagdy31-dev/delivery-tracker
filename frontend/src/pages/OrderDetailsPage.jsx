import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CircleAlert, CircleCheck, LoaderCircle, Phone } from 'lucide-react'
import AppShell from '../components/AppShell.jsx'
import StatusPill from '../components/StatusPill.jsx'
import StatusTrack from '../components/StatusTrack.jsx'
import useAuth from '../context/useAuth.js'
import { cancelOrder, getOrder } from '../api/orders.js'
import { statusInfo } from '../utils/orderStatus.js'
import { DELIVERY_WINDOWS, formatDeliveryDate, formatMoney } from '../utils/orderOptions.js'
import { orderLabel } from '../utils/format.js'
import '../styles/auth.css'
import '../styles/orders.css'
import '../styles/orders-list.css'
import '../styles/order-details.css'

function formatPhone(digits) {
  return digits?.length === 11 ? `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}` : digits
}

function formatCreated(iso) {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function OrderDetailsPage() {
  const { id } = useParams()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState({ phase: 'loading', order: null, error: '' })
  const [reloadKey, setReloadKey] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [actionError, setActionError] = useState('')
  const [justCancelled, setJustCancelled] = useState(false)
  const confirmRef = useRef(null)
  const cancelButtonRef = useRef(null)

  useEffect(() => {
    let active = true
    getOrder(id)
      .then(({ order }) => active && setState({ phase: 'ready', order, error: '' }))
      .catch((error) => {
        if (!active) return
        if (error?.status === 401) {
          logout()
          navigate('/login', { replace: true, state: { from: `/orders/${id}` } })
          return
        }
        setState({
          phase: error?.status === 404 ? 'missing' : 'error',
          order: null,
          error: error?.message || "Couldn't load this order.",
        })
      })
    return () => {
      active = false
    }
  }, [id, reloadKey, logout, navigate])

  const wasConfirming = useRef(false)
  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
    else if (wasConfirming.current) cancelButtonRef.current?.focus()
    wasConfirming.current = confirming
  }, [confirming])

  function retry() {
    setState({ phase: 'loading', order: null, error: '' })
    setReloadKey((k) => k + 1)
  }

  function closeConfirm() {
    setConfirming(false)
  }

  async function confirmCancel() {
    setCancelling(true)
    setActionError('')
    try {
      const { order } = await cancelOrder(id)
      setState({ phase: 'ready', order, error: '' })
      setConfirming(false)
      setJustCancelled(true)
    } catch (error) {
      if (error?.status === 401) {
        logout()
        navigate('/login', { replace: true, state: { from: `/orders/${id}` } })
        return
      }
      setActionError(error?.message || "Couldn't cancel the order. Please try again.")
      setConfirming(false)
      if (error?.status === 409) {
        getOrder(id)
          .then(({ order }) => setState({ phase: 'ready', order, error: '' }))
          .catch(() => {})
      }
    } finally {
      setCancelling(false)
    }
  }

  const backLink = (
    <Link to="/orders" className="details-back">
      <ArrowLeft size={14} aria-hidden="true" />
      My orders
    </Link>
  )

  if (state.phase === 'loading') {
    return (
      <AppShell>
        {backLink}
        <div className="details-title" aria-busy="true">
          <h1>Order {id}</h1>
          <p className="auth-lead">Loading…</p>
        </div>
        <div className="orders-panel details-track-panel">
          <span className="skeleton" style={{ width: '100%', height: 48 }} />
        </div>
        <div className="details-grid">
          {[0, 1].map((i) => (
            <div key={i} className="details-card">
              <span className="skeleton" style={{ width: 120 }} />
              <span className="skeleton" style={{ width: '80%', marginTop: 16 }} />
              <span className="skeleton" style={{ width: '60%', marginTop: 8 }} />
            </div>
          ))}
        </div>
      </AppShell>
    )
  }

  if (state.phase === 'missing' || state.phase === 'error') {
    const missing = state.phase === 'missing'
    return (
      <AppShell>
        {backLink}
        <div className="details-title">
          <h1>{missing ? 'Order not found' : `Order ${id}`}</h1>
        </div>
        <div className="orders-panel orders-message" role="alert">
          <CircleAlert size={16} className="orders-message-icon" aria-hidden="true" />
          <span>
            {missing ? `${state.error} It may belong to another account, or the link is mistyped.` : state.error}
          </span>
          {missing ? (
            <Link to="/orders" className="text-button">
              See all orders
            </Link>
          ) : (
            <button type="button" className="text-button" onClick={retry}>
              Retry
            </button>
          )}
        </div>
      </AppShell>
    )
  }

  const { order } = state
  const info = statusInfo(order.status)
  const slot = DELIVERY_WINDOWS.find((w) => w.id === order.delivery.window)
  const canCancel = order.cancellable ?? order.status === 'pending'

  return (
    <AppShell>
      {backLink}

      <div className="details-title">
        <div>
          <div className="details-title-line">
            <h1>Order {orderLabel(order.id)}</h1>
            <StatusPill status={order.status} />
          </div>
          <p className="auth-lead">
            {info.hint}. Created {formatCreated(order.createdAt)}.
          </p>
        </div>
        {canCancel && !confirming && (
          <button
            type="button"
            ref={cancelButtonRef}
            className="btn btn-danger"
            onClick={() => {
              setActionError('')
              setConfirming(true)
            }}
          >
            Cancel order
          </button>
        )}
      </div>

      {confirming && (
        <div
          className="details-confirm"
          role="alertdialog"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-text"
          tabIndex={-1}
          ref={confirmRef}
          onKeyDown={(e) => e.key === 'Escape' && !cancelling && closeConfirm()}
        >
          <div>
            <h2 id="confirm-title">Cancel order {orderLabel(order.id)}?</h2>
            <p id="confirm-text">
              No courier will collect the parcel for {order.dropoff.name}. This can’t be undone; you’d need to
              create a new order.
            </p>
          </div>
          <div className="details-confirm-actions">
            <button type="button" className="btn btn-secondary" onClick={closeConfirm} disabled={cancelling}>
              Keep order
            </button>
            <button type="button" className="btn btn-danger-solid" onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? (
                <>
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  Cancelling…
                </>
              ) : (
                'Yes, cancel order'
              )}
            </button>
          </div>
        </div>
      )}

      {justCancelled && (
        <p className="details-notice" role="status">
          <CircleCheck size={16} aria-hidden="true" />
          Order cancelled. No courier will come for it.
        </p>
      )}
      {actionError && (
        <p className="details-notice is-error" role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          {actionError}
        </p>
      )}

      <section className="orders-panel details-track-panel" aria-labelledby="track-title">
        <h2 id="track-title" className="visually-hidden">
          Progress
        </h2>
        <StatusTrack order={order} />
      </section>

      <div className="details-grid">
        <div className="details-main">
          <section className="details-card" aria-labelledby="route-title">
            <h2 id="route-title">Route</h2>
            <dl className="details-route">
              <div className="details-route-stop">
                <dt>Pickup</dt>
                <dd>
                  <span className="details-strong">{order.pickup.address}</span>
                </dd>
              </div>
              <div className="details-route-stop">
                <dt>Drop-off</dt>
                <dd>
                  <span className="details-strong">{order.dropoff.name}</span>
                  <a className="details-phone" href={`tel:${order.dropoff.phone}`}>
                    {formatPhone(order.dropoff.phone)}
                  </a>
                  <span className="details-sub">
                    {order.dropoff.address}
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          <section className="details-card" aria-labelledby="package-title">
            <h2 id="package-title">Package</h2>
            <dl className="details-facts">
              <div>
                <dt>What’s inside</dt>
                <dd>{order.package.description}</dd>
              </div>
              <div>
                <dt>Weight</dt>
                <dd className="figure">{order.package.weightKg ? `${order.package.weightKg} kg` : '—'}</dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="details-side">
          <section className="details-card" aria-labelledby="courier-title">
            <h2 id="courier-title">Courier</h2>
            {order.courier ? (
              <div className="details-courier">
                <span className="details-avatar" aria-hidden="true">
                  {order.courier.name.trim().charAt(0).toUpperCase()}
                </span>
                <div className="details-courier-text">
                  <span className="details-strong">{order.courier.name}</span>
                  <span className="details-sub figure">{formatPhone(order.courier.phone)}</span>
                  {order.status === 'pending' && (
                    <span className="details-sub">
                      {order.assignment?.status === 'accepted' ? 'Accepted your order' : 'Waiting for them to accept'}
                    </span>
                  )}
                </div>
                <a className="btn btn-secondary details-call" href={`tel:${order.courier.phone}`}>
                  <Phone size={14} aria-hidden="true" />
                  Call
                </a>
              </div>
            ) : (
              <p className="details-empty">
                {order.status === 'cancelled'
                  ? 'No courier was assigned before the order was cancelled.'
                  : 'No courier yet. One is assigned before pickup, and their name and number appear here.'}
              </p>
            )}
          </section>

          <section className="details-card" aria-labelledby="when-title">
            <h2 id="when-title">Delivery</h2>
            <p className="details-when">{formatDeliveryDate(order.delivery.date)}</p>
            <p className="details-sub figure">
              {slot ? `${slot.label}, ${slot.range}` : order.delivery.window}
            </p>
          </section>

          <section className="details-card" aria-labelledby="money-title">
            <h2 id="money-title">Payment</h2>
            <dl className="details-money">
              <div>
                <dt>Delivery fee, paid at pickup</dt>
                <dd>{formatMoney(order.deliveryFee)}</dd>
              </div>
              <div>
                <dt>Collect from customer</dt>
                <dd>{order.collectAmount > 0 ? formatMoney(order.collectAmount) : '0.00'}</dd>
              </div>
              <div className="details-money-total">
                <dt>Total</dt>
                <dd>
                  {formatMoney(order.deliveryFee + order.collectAmount)} <span className="waybill-unit">EGP</span>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </AppShell>
  )
}
