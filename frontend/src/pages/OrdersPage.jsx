import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CircleAlert, RefreshCw, Search, X } from 'lucide-react'
import AppShell from '../components/AppShell.jsx'
import StatusPill from '../components/StatusPill.jsx'
import useAuth from '../context/useAuth.js'
import { listMyOrders } from '../api/orders.js'
import { ORDER_STATUSES } from '../utils/orderStatus.js'
import { DELIVERY_WINDOWS, formatMoney } from '../utils/orderOptions.js'
import { orderLabel } from '../utils/format.js'
import '../styles/auth.css'
import '../styles/orders.css'
import '../styles/orders-list.css'

const TABS = [{ id: 'all', label: 'All' }, ...ORDER_STATUSES]

function formatCreated(iso) {
  const date = new Date(iso)
  const today = new Date()
  const startOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOf(today) - startOf(date)) / 86400000)
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (days === 0) return `Today, ${time}`
  if (days === 1) return `Yesterday, ${time}`
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

function formatDeliveryDay(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

function formatPhone(digits) {
  return digits?.length === 11 ? `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}` : digits
}

function matches(order, query) {
  if (!query) return true
  const haystack = [
    order.id,
    order.dropoff.name,
    order.dropoff.phone,
    order.dropoff.address,
    order.package.description,
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(query.toLowerCase())
}

function summarize(counts, total) {
  if (total === 0) return 'Nothing sent yet.'
  const parts = []
  if (counts.pending) parts.push(`${counts.pending} waiting for a courier`)
  const moving = (counts.picked_up ?? 0) + (counts.in_transit ?? 0)
  if (moving) parts.push(`${moving} on the way`)
  if (counts.delivered) parts.push(`${counts.delivered} delivered`)
  return parts.length ? parts.join(' · ') : `${total} ${total === 1 ? 'order' : 'orders'}, none active.`
}

export default function OrdersPage() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = TABS.some((t) => t.id === searchParams.get('status')) ? searchParams.get('status') : 'all'
  const [query, setQuery] = useState('')
  const [state, setState] = useState({ phase: 'loading', orders: [], error: '', updatedAt: null })
  const [refreshing, setRefreshing] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    listMyOrders()
      .then(({ orders }) => {
        if (active) setState({ phase: 'ready', orders, error: '', updatedAt: new Date() })
      })
      .catch((error) => {
        if (!active) return
        if (error?.status === 401) {
          logout()
          navigate('/login', { replace: true, state: { from: '/orders' } })
          return
        }
        setState((s) => ({
          ...s,
          phase: s.orders.length ? 'ready' : 'error',
          error: error?.message || "Couldn't load your orders.",
        }))
      })
      .finally(() => {
        if (active) setRefreshing(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey, logout, navigate])

  const load = useCallback(({ quiet = false } = {}) => {
    if (quiet) setRefreshing(true)
    else setState((s) => ({ ...s, phase: 'loading', error: '' }))
    setReloadKey((k) => k + 1)
  }, [])

  const counts = useMemo(() => {
    const result = { all: state.orders.length }
    for (const order of state.orders) result[order.status] = (result[order.status] ?? 0) + 1
    return result
  }, [state.orders])

  const visible = state.orders.filter(
    (o) => (activeTab === 'all' || o.status === activeTab) && matches(o, query.trim()),
  )
  const totals = visible.reduce(
    (sum, o) => ({ fee: sum.fee + o.deliveryFee, collect: sum.collect + o.collectAmount }),
    { fee: 0, collect: 0 },
  )

  function selectTab(id) {
    setSearchParams(id === 'all' ? {} : { status: id }, { replace: true })
  }

  const hasOrders = state.orders.length > 0
  const activeLabel = TABS.find((t) => t.id === activeTab).label

  return (
    <AppShell>
      <div className="orders-head">
        <div className="order-title-row">
          <h1>My orders</h1>
          <p className="auth-lead">
            {state.phase === 'loading' ? 'Loading your orders…' : summarize(counts, state.orders.length)}
          </p>
        </div>
        <Link to="/orders/new" className="btn btn-primary">
          New order
        </Link>
      </div>

      {state.phase === 'error' ? (
        <div className="orders-panel orders-message" role="alert">
          <CircleAlert size={16} className="orders-message-icon" aria-hidden="true" />
          <span>Couldn’t load your orders. {state.error}</span>
          <button type="button" className="text-button" onClick={() => load()}>
            Retry
          </button>
        </div>
      ) : state.phase === 'ready' && !hasOrders ? (
        <div className="orders-panel orders-empty">
          <h2>No orders yet</h2>
          <p>Create an order with the pickup and drop-off addresses, and a courier collects the parcel from you.</p>
          <Link to="/orders/new" className="btn btn-secondary">
            Create your first order
          </Link>
        </div>
      ) : (
        <section className="orders-panel" aria-labelledby="orders-list-title" aria-busy={state.phase === 'loading'}>
          <h2 id="orders-list-title" className="visually-hidden">
            {activeLabel} orders
          </h2>

          <div className="orders-toolbar">
            <div className="orders-tabs" role="tablist" aria-label="Filter by status">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className="orders-tab"
                  onClick={() => selectTab(tab.id)}
                >
                  {tab.label}
                  <span className={counts[tab.id] ? 'orders-tab-count' : 'orders-tab-count is-zero'}>
                    {state.phase === 'loading' ? '–' : (counts[tab.id] ?? 0)}
                  </span>
                </button>
              ))}
            </div>

            <div className="orders-tools">
              <label className="orders-search">
                <Search size={14} aria-hidden="true" />
                <span className="visually-hidden">Search orders</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Order, customer or phone"
                />
              </label>
              <button
                type="button"
                className="btn btn-secondary orders-refresh"
                onClick={() => load({ quiet: true })}
                disabled={refreshing || state.phase === 'loading'}
                aria-label="Refresh orders"
                title={state.updatedAt ? `Updated ${state.updatedAt.toLocaleTimeString('en-GB')}` : undefined}
              >
                <RefreshCw size={14} className={refreshing ? 'spin' : undefined} aria-hidden="true" />
              </button>
            </div>
          </div>

          {state.error && state.phase === 'ready' && (
            <p className="orders-stale" role="status">
              Couldn’t refresh: {state.error} Showing the orders loaded at{' '}
              {state.updatedAt?.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.
            </p>
          )}

          <table className="orders-table">
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
                <th scope="col">Package</th>
                <th scope="col">Delivery</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">
                  Fee
                </th>
                <th scope="col" className="num">
                  Collect
                </th>
              </tr>
            </thead>
            <tbody>
              {state.phase === 'loading'
                ? [0, 1, 2, 3].map((i) => (
                    <tr key={i} className="orders-row is-loading" aria-hidden="true">
                      {[88, 140, 160, 96, 72, 56, 64].map((w, j) => (
                        <td key={j} className={j >= 5 ? 'num' : undefined}>
                          <span className="skeleton" style={{ width: w }} />
                        </td>
                      ))}
                    </tr>
                  ))
                : visible.map((order) => {
                    const slot = DELIVERY_WINDOWS.find((w) => w.id === order.delivery.window)
                    return (
                      <tr
                        key={order.id}
                        className="orders-row is-link"
                        onClick={(e) => {
                          if (e.target.closest('a') || window.getSelection()?.toString()) return
                          navigate(`/orders/${order.id}`)
                        }}
                      >
                        <td className="cell-order">
                          <Link to={`/orders/${order.id}`} className="order-id">
                            {orderLabel(order.id)}
                          </Link>
                          <span className="cell-sub">{formatCreated(order.createdAt)}</span>
                        </td>
                        <td className="cell-customer">
                          <span className="cell-main">{order.dropoff.name}</span>
                          <span className="cell-sub">
                            <span className="figure">{formatPhone(order.dropoff.phone)}</span>
                          </span>
                        </td>
                        <td className="cell-package">
                          <span className="cell-main cell-truncate">{order.package.description}</span>
                          <span className="cell-sub">
                            {order.package.weightKg ? `${order.package.weightKg} kg` : ''}
                          </span>
                        </td>
                        <td className="cell-delivery">
                          <span className="cell-main">{formatDeliveryDay(order.delivery.date)}</span>
                          <span className="cell-sub figure">{slot?.range}</span>
                        </td>
                        <td className="cell-status">
                          <StatusPill status={order.status} />
                        </td>
                        <td className="num cell-fee">
                          <span className="cell-label">Fee </span>
                          {formatMoney(order.deliveryFee)}
                        </td>
                        <td className="num cell-collect">
                          <span className="cell-label">Collect </span>
                          {order.collectAmount > 0 ? formatMoney(order.collectAmount) : <span className="dash">—</span>}
                        </td>
                      </tr>
                    )
                  })}
            </tbody>
            {state.phase === 'ready' && visible.length > 1 && (
              <tfoot>
                <tr>
                  <th scope="row" colSpan={2}>
                    {visible.length} orders shown
                  </th>
                  <td className="cell-package" />
                  <td colSpan={2} />
                  <td className="num">
                    <span className="cell-label">Fees </span>
                    {formatMoney(totals.fee)}
                  </td>
                  <td className="num">
                    <span className="cell-label">To collect </span>
                    {formatMoney(totals.collect)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>

          {state.phase === 'ready' && visible.length === 0 && (
            <div className="orders-filter-empty">
              {query.trim() ? (
                <>
                  No {activeTab === 'all' ? '' : `${activeLabel.toLowerCase()} `}orders match “{query.trim()}”.{' '}
                  <button type="button" className="text-button" onClick={() => setQuery('')}>
                    <X size={12} aria-hidden="true" /> Clear search
                  </button>
                </>
              ) : (
                <>No {activeLabel.toLowerCase()} orders right now.</>
              )}
            </div>
          )}
        </section>
      )}
    </AppShell>
  )
}
