import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, CircleAlert, CircleCheck, LoaderCircle, RefreshCw, Search, Trash2, X } from 'lucide-react'
import AppShell from '../components/AppShell.jsx'
import useAuth from '../context/useAuth.js'
import { deleteOrder, listAllOrders, updateStatus } from '../api/admin.js'
import { ORDER_STATUSES, statusInfo } from '../utils/orderStatus.js'
import { formatMoney } from '../utils/orderOptions.js'
import { formatAgo, formatPhone, orderLabel } from '../utils/format.js'
import '../styles/auth.css'
import '../styles/orders.css'
import '../styles/orders-list.css'
import '../styles/order-details.css'
import '../styles/admin.css'

const TABS = [{ id: 'all', label: 'All' }, ...ORDER_STATUSES]

function matches(order, query) {
  if (!query) return true
  return [order.id, order.seller?.name, order.seller?.phone, order.dropoff.name, order.dropoff.phone, order.dropoff.address, order.courier?.name]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(query.toLowerCase())
}

function summarize(orders) {
  if (!orders.length) return 'No orders in the system yet.'
  const count = (fn) => orders.filter(fn).length
  const parts = [`${orders.length} ${orders.length === 1 ? 'order' : 'orders'}`]
  const pending = count((o) => o.status === 'pending')
  const unassigned = count((o) => o.status === 'pending' && !o.courier)
  const moving = count((o) => o.status === 'picked_up' || o.status === 'in_transit')
  if (pending) parts.push(`${pending} pending`)
  if (unassigned) parts.push(`${unassigned} without a courier`)
  if (moving) parts.push(`${moving} on the way`)
  return parts.join(' · ')
}

function StatusSelect({ order, saving, saved, onChange }) {
  const tone = statusInfo(order.status).tone
  return (
    <span className="status-select-wrap">
      <select
        className={`status-select status-${tone}`}
        value={order.status}
        onChange={(e) => onChange(order, e.target.value)}
        disabled={saving}
        aria-label={`Status of order ${orderLabel(order.id)}`}
      >
        {ORDER_STATUSES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      <span className="status-select-state" aria-live="polite">
        {saving ? (
          <LoaderCircle size={14} className="spin" aria-label="Saving" />
        ) : saved ? (
          <Check size={14} aria-label="Saved" />
        ) : null}
      </span>
    </span>
  )
}

export default function ManageOrdersPage() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = TABS.some((t) => t.id === searchParams.get('status')) ? searchParams.get('status') : 'all'
  const [query, setQuery] = useState('')
  const [state, setState] = useState({ phase: 'loading', orders: [], error: '' })
  const [reloadKey, setReloadKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState({}) // { [id]: true }
  const [saved, setSaved] = useState({}) // { [id]: true } for a moment after a save
  const [confirmDelete, setConfirmDelete] = useState(null) // order
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState(null)
  const confirmRef = useRef(null)
  const deleteTriggerRef = useRef(null)

  const endSession = useCallback(() => {
    logout()
    navigate('/login', { replace: true, state: { from: '/admin' } })
  }, [logout, navigate])

  useEffect(() => {
    let active = true
    listAllOrders()
      .then(({ orders }) => active && setState({ phase: 'ready', orders, error: '' }))
      .catch((error) => {
        if (!active) return
        if (error?.status === 401) return endSession()
        setState((s) => ({
          ...s,
          phase: s.orders.length ? 'ready' : 'error',
          error: error?.message || "Couldn't load the orders.",
        }))
      })
      .finally(() => active && setRefreshing(false))
    return () => {
      active = false
    }
  }, [reloadKey, endSession])

  const restoreFocus = useRef(false)
  useEffect(() => {
    if (confirmDelete) confirmRef.current?.focus()
    else if (restoreFocus.current) {
      restoreFocus.current = false
      deleteTriggerRef.current?.focus()
    }
  }, [confirmDelete])

  function reload({ quiet = false } = {}) {
    if (quiet) setRefreshing(true)
    else setState((s) => ({ ...s, phase: 'loading', error: '' }))
    setReloadKey((k) => k + 1)
  }

  async function changeStatus(order, status) {
    setSaving((s) => ({ ...s, [order.id]: true }))
    setNotice(null)
    try {
      const { order: updated } = await updateStatus(order.id, status)
      setState((s) => ({ ...s, orders: s.orders.map((o) => (o.id === order.id ? updated : o)) }))
      setSaved((s) => ({ ...s, [order.id]: true }))
      setTimeout(() => setSaved((s) => ({ ...s, [order.id]: false })), 2000)
    } catch (error) {
      if (error?.status === 401) return endSession()
      setNotice({ tone: 'error', text: `${orderLabel(order.id)}: ${error?.message || "Couldn't save the status."}` })
      if (error?.status === 404) reload({ quiet: true })
    } finally {
      setSaving((s) => ({ ...s, [order.id]: false }))
    }
  }

  function askDelete(order, trigger) {
    deleteTriggerRef.current = trigger
    setNotice(null)
    setConfirmDelete(order)
  }

  function closeDelete() {
    restoreFocus.current = true
    setConfirmDelete(null)
  }

  async function confirmDeleteOrder() {
    const order = confirmDelete
    setDeleting(true)
    try {
      await deleteOrder(order.id)
      setState((s) => ({ ...s, orders: s.orders.filter((o) => o.id !== order.id) }))
      setConfirmDelete(null)
      setNotice({ tone: 'positive', text: `Order ${orderLabel(order.id)} deleted.` })
    } catch (error) {
      if (error?.status === 401) return endSession()
      setConfirmDelete(null)
      setNotice({ tone: 'error', text: error?.message || "Couldn't delete the order." })
      if (error?.status === 404) reload({ quiet: true })
    } finally {
      setDeleting(false)
    }
  }

  const counts = useMemo(() => {
    const result = { all: state.orders.length }
    for (const order of state.orders) result[order.status] = (result[order.status] ?? 0) + 1
    return result
  }, [state.orders])

  const visible = state.orders.filter(
    (o) => (activeTab === 'all' || o.status === activeTab) && matches(o, query.trim()),
  )
  const activeLabel = TABS.find((t) => t.id === activeTab).label

  return (
    <AppShell>
      <div className="orders-head">
        <div className="order-title-row">
          <h1>Manage orders</h1>
          <p className="auth-lead">{state.phase === 'loading' ? 'Loading orders…' : summarize(state.orders)}</p>
        </div>
      </div>

      {notice && (
        <p className={`details-notice${notice.tone === 'error' ? ' is-error' : ''}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          {notice.tone === 'error' ? <CircleAlert size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
          {notice.text}
        </p>
      )}

      {confirmDelete && (
        <div
          className="details-confirm"
          role="alertdialog"
          aria-labelledby="delete-title"
          aria-describedby="delete-text"
          tabIndex={-1}
          ref={confirmRef}
          onKeyDown={(e) => e.key === 'Escape' && !deleting && closeDelete()}
        >
          <div>
            <h2 id="delete-title">Delete order {orderLabel(confirmDelete.id)}?</h2>
            <p id="delete-text">
              {confirmDelete.seller?.name ?? 'The seller'}’s order for {confirmDelete.dropoff.name} disappears for the
              seller and the courier too. This can’t be undone.
            </p>
          </div>
          <div className="details-confirm-actions">
            <button type="button" className="btn btn-secondary" onClick={closeDelete} disabled={deleting}>
              Keep order
            </button>
            <button type="button" className="btn btn-danger-solid" onClick={confirmDeleteOrder} disabled={deleting}>
              {deleting ? (
                <>
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  Deleting…
                </>
              ) : (
                'Delete order'
              )}
            </button>
          </div>
        </div>
      )}

      {state.phase === 'error' ? (
        <div className="orders-panel orders-message" role="alert">
          <CircleAlert size={16} className="orders-message-icon" aria-hidden="true" />
          <span>Couldn’t load the orders. {state.error}</span>
          <button type="button" className="text-button" onClick={() => reload()}>
            Retry
          </button>
        </div>
      ) : (
        <section className="orders-panel" aria-labelledby="admin-list-title" aria-busy={state.phase === 'loading'}>
          <h2 id="admin-list-title" className="visually-hidden">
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
                  onClick={() => setSearchParams(tab.id === 'all' ? {} : { status: tab.id }, { replace: true })}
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
                  placeholder="Search orders"
                />
              </label>
              <button
                type="button"
                className="btn btn-secondary orders-refresh"
                onClick={() => reload({ quiet: true })}
                disabled={refreshing || state.phase === 'loading'}
                aria-label="Refresh orders"
              >
                <RefreshCw size={14} className={refreshing ? 'spin' : undefined} aria-hidden="true" />
              </button>
            </div>
          </div>

          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Seller</th>
                <th scope="col">Customer</th>
                <th scope="col">Courier</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">
                  Fee
                </th>
                <th scope="col" className="num">
                  Collect
                </th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {state.phase === 'loading'
                ? [0, 1, 2, 3, 4].map((i) => (
                    <tr key={i} className="admin-row is-loading" aria-hidden="true">
                      {[88, 120, 120, 96, 120, 48, 56, 20].map((w, j) => (
                        <td key={j} className={j === 5 || j === 6 ? 'num' : undefined}>
                          <span className="skeleton" style={{ width: w }} />
                        </td>
                      ))}
                    </tr>
                  ))
                : visible.map((order) => (
                    <tr key={order.id} className="admin-row">
                      <td className="a-order">
                        <span className="order-id">{orderLabel(order.id)}</span>
                        <span className="cell-sub">{formatAgo(order.createdAt)}</span>
                      </td>
                      <td className="a-seller">
                        <span className="cell-label">Seller</span>
                        <span className="cell-main">{order.seller?.name ?? '—'}</span>
                        <span className="cell-sub figure">{formatPhone(order.seller?.phone)}</span>
                      </td>
                      <td className="a-customer">
                        <span className="cell-label">Customer</span>
                        <span className="cell-main">{order.dropoff.name}</span>
                        <span className="cell-sub">{order.dropoff.address}</span>
                      </td>
                      <td className="a-courier">
                        <span className="cell-label">Courier</span>
                        {order.courier ? (
                          <>
                            <span className="cell-main">{order.courier.name}</span>
                            <span className="cell-sub">
                              {order.assignment?.status === 'awaiting' ? 'Not accepted yet' : 'Accepted'}
                            </span>
                          </>
                        ) : order.status === 'pending' ? (
                          <span className="cell-main admin-unassigned">Unassigned</span>
                        ) : (
                          <span className="cell-main dash">No courier</span>
                        )}
                      </td>
                      <td className="a-status">
                        <StatusSelect order={order} saving={saving[order.id]} saved={saved[order.id]} onChange={changeStatus} />
                      </td>
                      <td className="num a-fee">
                        <span className="cell-label">Fee </span>
                        {formatMoney(order.deliveryFee)}
                      </td>
                      <td className="num a-collect">
                        <span className="cell-label">Collect </span>
                        {order.collectAmount > 0 ? formatMoney(order.collectAmount) : <span className="dash">—</span>}
                      </td>
                      <td className="a-actions">
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Delete order ${orderLabel(order.id)}`}
                          title="Delete order"
                          onClick={(e) => askDelete(order, e.currentTarget)}
                          disabled={Boolean(confirmDelete)}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
            </tbody>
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
              ) : state.orders.length === 0 ? (
                <>No orders in the system yet. They appear here as sellers create them.</>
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
