import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleAlert, CircleCheck, LoaderCircle, RefreshCw } from 'lucide-react'
import AppShell from '../components/AppShell.jsx'
import StatusPill from '../components/StatusPill.jsx'
import useAuth from '../context/useAuth.js'
import { listAssignments, reassignOrder } from '../api/admin.js'
import { DELIVERY_WINDOWS } from '../utils/orderOptions.js'
import { formatDeliveryDay, formatPhone, orderLabel } from '../utils/format.js'
import '../styles/auth.css'
import '../styles/orders.css'
import '../styles/orders-list.css'
import '../styles/order-details.css'
import '../styles/courier.css'
import '../styles/assignments.css'

function MoveControl({ order, couriers, busy, onMove, verb }) {
  const [target, setTarget] = useState('')
  const options = couriers.filter((c) => c.id !== order.courier?.id)
  const selectId = `move-${order.id}`
  return (
    <div className="move-control">
      <label className="visually-hidden" htmlFor={selectId}>
        {verb} order {orderLabel(order.id)} to
      </label>
      <select
        id={selectId}
        className="field-input field-select move-select"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        disabled={busy}
      >
        <option value="">{order.courier ? 'Move to…' : 'Choose a courier…'}</option>
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {order.declinedBy?.includes(c.id) ? ' (declined before)' : ''}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn btn-secondary move-button"
        disabled={!target || busy}
        onClick={() => onMove(order, couriers.find((c) => c.id === target))}
      >
        {busy ? <LoaderCircle size={14} className="spin" aria-label={`${verb}ing`} /> : verb}
      </button>
    </div>
  )
}

function AssignmentRow({ order, couriers, busy, onMove }) {
  const slot = DELIVERY_WINDOWS.find((w) => w.id === order.delivery.window)
  const withParcel = order.courier && order.status !== 'pending'
  return (
    <li className="assign-row">
      <div className="assign-row-head">
        <span className="order-id">{orderLabel(order.id)}</span>
        <StatusPill status={order.status} />
      </div>
      <div className="assign-row-what">
        <span className="assign-row-line">
          To {order.dropoff.name}, {order.dropoff.address}
        </span>
        <span className="assign-row-sub">
          {formatDeliveryDay(order.delivery.date)}, <span className="figure">{slot?.range}</span> · from{' '}
          {order.seller?.name ?? 'seller'}
        </span>
      </div>
      <div className="assign-row-state">
        {order.courier ? (
          <>
            <span className={order.assignment?.status === 'accepted' ? undefined : 'assign-row-waiting'}>
              {order.assignment?.status === 'accepted' ? 'Accepted' : 'Not accepted yet'}
            </span>
            {withParcel && <span className="assign-row-sub">Parcel is with them</span>}
          </>
        ) : order.declinedBy?.length > 0 ? (
          <span className="assign-row-sub">Declined by every courier it was offered</span>
        ) : (
          <span className="assign-row-sub">Not assigned yet</span>
        )}
      </div>
      <MoveControl order={order} couriers={couriers} busy={busy} onMove={onMove} verb={order.courier ? 'Move' : 'Assign'} />
    </li>
  )
}

export default function CourierAssignmentsPage() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState({ phase: 'loading', couriers: [], orders: [], error: '' })
  const [reloadKey, setReloadKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [busy, setBusy] = useState({})
  const [notice, setNotice] = useState(null)

  const endSession = useCallback(() => {
    logout()
    navigate('/login', { replace: true, state: { from: '/admin/assignments' } })
  }, [logout, navigate])

  useEffect(() => {
    let active = true
    listAssignments()
      .then(({ couriers, orders }) => active && setState({ phase: 'ready', couriers, orders, error: '' }))
      .catch((error) => {
        if (!active) return
        if (error?.status === 401) return endSession()
        setState((s) => ({
          ...s,
          phase: s.couriers.length ? 'ready' : 'error',
          error: error?.message || "Couldn't load the assignments.",
        }))
      })
      .finally(() => active && setRefreshing(false))
    return () => {
      active = false
    }
  }, [reloadKey, endSession])

  function reload({ quiet = false } = {}) {
    if (quiet) setRefreshing(true)
    else setState((s) => ({ ...s, phase: 'loading', error: '' }))
    setReloadKey((k) => k + 1)
  }

  async function move(order, courier) {
    setBusy((b) => ({ ...b, [order.id]: true }))
    setNotice(null)
    try {
      const { order: updated } = await reassignOrder(order.id, courier.id)
      setState((s) => ({ ...s, orders: s.orders.map((o) => (o.id === order.id ? updated : o)) }))
      setNotice({
        tone: 'positive',
        text: order.courier
          ? `${orderLabel(order.id)} moved from ${order.courier.name} to ${courier.name}. It waits for them to accept.`
          : `${orderLabel(order.id)} assigned to ${courier.name}. It waits for them to accept.`,
      })
    } catch (error) {
      if (error?.status === 401) return endSession()
      setNotice({ tone: 'error', text: error?.message || "Couldn't reassign the order." })
      if (error?.status === 404 || error?.status === 409) reload({ quiet: true })
    } finally {
      setBusy((b) => ({ ...b, [order.id]: false }))
    }
  }

  const unassigned = state.orders.filter((o) => !o.courier)
  const byCourier = state.couriers.map((c) => {
    const orders = state.orders.filter((o) => o.courier?.id === c.id)
    return {
      ...c,
      orders,
      awaiting: orders.filter((o) => o.assignment?.status === 'awaiting').length,
      moving: orders.filter((o) => o.status !== 'pending').length,
    }
  })

  const summary =
    state.phase === 'loading'
      ? 'Loading assignments…'
      : [
          unassigned.length
            ? `${unassigned.length} ${unassigned.length === 1 ? 'order needs' : 'orders need'} a courier`
            : 'Every open order has a courier',
          ...byCourier.map((c) => `${c.name.split(' ')[0]} ${c.orders.length} open`),
        ].join(' · ')

  return (
    <AppShell>
      <div className="orders-head">
        <div className="order-title-row">
          <h1>Courier assignments</h1>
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
          <span>Couldn’t load the assignments. {state.error}</span>
          <button type="button" className="text-button" onClick={() => reload()}>
            Retry
          </button>
        </div>
      ) : state.phase === 'loading' ? (
        <div className="assign-grid" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="assign-courier" aria-hidden="true">
              <span className="skeleton" style={{ width: 160 }} />
              <span className="skeleton" style={{ width: '80%', marginTop: 24 }} />
              <span className="skeleton" style={{ width: '60%', marginTop: 10 }} />
            </div>
          ))}
        </div>
      ) : (
        <>
          {unassigned.length > 0 && (
            <section className="assign-needs" aria-labelledby="needs-title">
              <h2 id="needs-title">
                Needs a courier <span className="orders-tab-count">{unassigned.length}</span>
              </h2>
              <ul className="assign-list">
                {unassigned.map((order) => (
                  <AssignmentRow key={order.id} order={order} couriers={state.couriers} busy={busy[order.id]} onMove={move} />
                ))}
              </ul>
            </section>
          )}

          {state.couriers.length === 0 ? (
            <p className="courier-empty assign-gap">
              There are no courier accounts yet. Couriers are added by the backend.
            </p>
          ) : (
            <div className="assign-grid">
              {byCourier.map((courier) => (
                <section key={courier.id} className="assign-courier" aria-labelledby={`c-${courier.id}`}>
                  <header className="assign-courier-head">
                    <span className="details-avatar" aria-hidden="true">
                      {courier.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="assign-courier-name">
                      <h2 id={`c-${courier.id}`}>{courier.name}</h2>
                      <a className="details-phone" href={`tel:${courier.phone}`}>
                        {formatPhone(courier.phone)}
                      </a>
                    </div>
                    <dl className="assign-load">
                      <div>
                        <dt>Open</dt>
                        <dd>{courier.orders.length}</dd>
                      </div>
                      <div>
                        <dt>To accept</dt>
                        <dd>{courier.awaiting}</dd>
                      </div>
                      <div>
                        <dt>On the way</dt>
                        <dd>{courier.moving}</dd>
                      </div>
                    </dl>
                  </header>
                  {courier.orders.length ? (
                    <ul className="assign-list">
                      {courier.orders.map((order) => (
                        <AssignmentRow key={order.id} order={order} couriers={state.couriers} busy={busy[order.id]} onMove={move} />
                      ))}
                    </ul>
                  ) : (
                    <p className="assign-empty">No open orders. New orders go to the courier with the fewest.</p>
                  )}
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  )
}
