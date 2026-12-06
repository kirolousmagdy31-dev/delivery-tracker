import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleAlert, CircleCheck, RefreshCw } from 'lucide-react'
import AppShell from '../components/AppShell.jsx'
import AssignmentCard from '../components/AssignmentCard.jsx'
import StatusPill from '../components/StatusPill.jsx'
import useAuth from '../context/useAuth.js'
import { acceptOrder, declineOrder, listAssignedOrders, updateOrderStatus } from '../api/courier.js'
import { formatDeliveryDay, orderLabel } from '../utils/format.js'
import { DELIVERY_WINDOWS, formatMoney } from '../utils/orderOptions.js'
import '../styles/auth.css'
import '../styles/orders.css'
import '../styles/orders-list.css'
import '../styles/order-details.css'
import '../styles/courier.css'

const DONE_LIMIT = 5

function nextStepNotice(order) {
  const customer = order.dropoff.name
  if (order.status === 'picked_up') {
    const slot = DELIVERY_WINDOWS.find((w) => w.id === order.delivery.window)
    return `${orderLabel(order.id)} picked up. Deliver it to ${customer} on ${formatDeliveryDay(order.delivery.date)}, ${slot?.range}.`
  }
  if (order.status === 'in_transit') return `${orderLabel(order.id)} is on its way. Call ${customer} to agree a drop-off time.`
  if (order.status === 'delivered') {
    return order.collectAmount > 0
      ? `${orderLabel(order.id)} delivered. Hand the ${formatMoney(order.collectAmount)} EGP you collected to ${order.seller?.name ?? 'the seller'}.`
      : `${orderLabel(order.id)} delivered.`
  }
  return `${orderLabel(order.id)} updated.`
}

const lastChange = (order) => order.statusHistory.at(-1)?.at ?? order.createdAt

function groupOrders(orders) {
  const awaiting = []
  const active = []
  const done = []
  for (const order of orders) {
    if (order.status === 'delivered' || order.status === 'cancelled') done.push(order)
    else if (order.assignment?.status === 'accepted') active.push(order)
    else if (order.status === 'pending') awaiting.push(order)
    else active.push(order)
  }
  const byDelivery = (a, b) => (a.delivery.date + a.delivery.window).localeCompare(b.delivery.date + b.delivery.window)
  done.sort((a, b) => lastChange(b).localeCompare(lastChange(a)))
  return { awaiting: awaiting.sort(byDelivery), active: active.sort(byDelivery), done }
}

export default function CourierOrdersPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState({ phase: 'loading', orders: [], error: '' })
  const [reloadKey, setReloadKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [busy, setBusy] = useState({}) // { [orderId]: 'accept' | 'decline' }
  const [notice, setNotice] = useState(null) // { tone: 'positive' | 'error', text }

  const endSession = useCallback(() => {
    logout()
    navigate('/login', { replace: true, state: { from: '/courier' } })
  }, [logout, navigate])

  useEffect(() => {
    let active = true
    listAssignedOrders(user.id)
      .then(({ orders }) => active && setState({ phase: 'ready', orders, error: '' }))
      .catch((error) => {
        if (!active) return
        if (error?.status === 401) return endSession()
        setState((s) => ({
          ...s,
          phase: s.orders.length ? 'ready' : 'error',
          error: error?.message || "Couldn't load your orders.",
        }))
      })
      .finally(() => active && setRefreshing(false))
    return () => {
      active = false
    }
  }, [user.id, reloadKey, endSession])

  function reload({ quiet = false } = {}) {
    if (quiet) setRefreshing(true)
    else setState((s) => ({ ...s, phase: 'loading', error: '' }))
    setReloadKey((k) => k + 1)
  }

  async function act(order, kind, status) {
    setBusy((b) => ({ ...b, [order.id]: kind }))
    setNotice(null)
    try {
      if (kind === 'status') {
        const { order: updated } = await updateOrderStatus(order.id, status)
        setState((s) => ({ ...s, orders: s.orders.map((o) => (o.id === order.id ? { ...o, ...updated } : o)) }))
        setNotice({ tone: 'positive', text: nextStepNotice(updated) })
      } else if (kind === 'accept') {
        const { order: updated } = await acceptOrder(order.id)
        setState((s) => ({ ...s, orders: s.orders.map((o) => (o.id === order.id ? { ...o, ...updated } : o)) }))
        setNotice({ tone: 'positive', text: `${orderLabel(order.id)} accepted. Call ${order.seller?.name ?? 'the seller'} to arrange pickup.` })
      } else {
        const { reassigned } = await declineOrder(order.id)
        setState((s) => ({ ...s, orders: s.orders.filter((o) => o.id !== order.id) }))
        setNotice({
          tone: 'positive',
          text: reassigned
            ? `${orderLabel(order.id)} declined. It’s gone to another courier.`
            : `${orderLabel(order.id)} declined. It’s back with dispatch to assign.`,
        })
      }
    } catch (error) {
      if (error?.status === 401) return endSession()
      setNotice({ tone: 'error', text: error?.message || 'Something went wrong. Please try again.' })
      if (error?.status === 404 || error?.status === 409) reload({ quiet: true })
    } finally {
      setBusy((b) => {
        const next = { ...b }
        delete next[order.id]
        return next
      })
    }
  }

  const { awaiting, active, done } = groupOrders(state.orders)
  const summary =
    state.phase === 'loading'
      ? 'Loading your orders…'
      : [
          awaiting.length && `${awaiting.length} waiting for your answer`,
          active.length && `${active.length} to deliver`,
        ]
          .filter(Boolean)
          .join(' · ') || 'Nothing to do right now.'

  return (
    <AppShell>
      <div className="orders-head">
        <div className="order-title-row">
          <h1>Assigned orders</h1>
          <p className="auth-lead">{summary}</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => reload({ quiet: true })}
          disabled={refreshing || state.phase === 'loading'}
        >
          <RefreshCw size={14} className={refreshing ? 'spin' : undefined} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {notice && (
        <p className={`details-notice${notice.tone === 'error' ? ' is-error' : ''}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          {notice.tone === 'error' ? <CircleAlert size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
          {notice.text}
        </p>
      )}

      {state.phase === 'error' ? (
        <div className="orders-panel orders-message" role="alert">
          <CircleAlert size={16} className="orders-message-icon" aria-hidden="true" />
          <span>Couldn’t load your orders. {state.error}</span>
          <button type="button" className="text-button" onClick={() => reload()}>
            Retry
          </button>
        </div>
      ) : state.phase === 'loading' ? (
        <section className="courier-section" aria-busy="true">
          <h2>Waiting for your answer</h2>
          {[0, 1].map((i) => (
            <div key={i} className="assignment is-skeleton" aria-hidden="true">
              <span className="skeleton" style={{ width: 140 }} />
              <span className="skeleton" style={{ width: '70%', marginTop: 20 }} />
              <span className="skeleton" style={{ width: '50%', marginTop: 10 }} />
            </div>
          ))}
        </section>
      ) : (
        <>
          <section className="courier-section" aria-labelledby="awaiting-title">
            <h2 id="awaiting-title">
              Waiting for your answer <span className="orders-tab-count">{awaiting.length}</span>
            </h2>
            {awaiting.length ? (
              awaiting.map((order) => (
                <AssignmentCard
                  key={order.id}
                  order={order}
                  busy={busy[order.id]}
                  onAccept={(o) => act(o, 'accept')}
                  onDecline={(o) => act(o, 'decline')}
                />
              ))
            ) : (
              <p className="courier-empty">No new orders to answer. New ones appear here as sellers book them.</p>
            )}
          </section>

          <section className="courier-section" aria-labelledby="active-title">
            <h2 id="active-title">
              To deliver <span className="orders-tab-count">{active.length}</span>
            </h2>
            {active.length ? (
              active.map((order) => (
                <AssignmentCard
                  key={order.id}
                  order={order}
                  busy={busy[order.id]}
                  onAdvance={(o, status) => act(o, 'status', status)}
                />
              ))
            ) : (
              <p className="courier-empty">Nothing to deliver yet. Orders you accept move here.</p>
            )}
          </section>

          {done.length > 0 && (
            <section className="courier-section" aria-labelledby="done-title">
              <h2 id="done-title">
                Done <span className="orders-tab-count">{done.length}</span>
              </h2>
              <ul className="courier-done">
                {done.slice(0, DONE_LIMIT).map((order) => (
                  <li key={order.id}>
                    <span className="order-id">{orderLabel(order.id)}</span>
                    <span className="courier-done-who">
                      {order.dropoff.name}, {order.dropoff.address}
                    </span>
                    <span className="courier-done-when">{formatDeliveryDay(order.delivery.date)}</span>
                    <StatusPill status={order.status} />
                  </li>
                ))}
              </ul>
              {done.length > DONE_LIMIT && (
                <p className="courier-empty">Showing the latest {DONE_LIMIT} of {done.length}.</p>
              )}
            </section>
          )}
        </>
      )}
    </AppShell>
  )
}
