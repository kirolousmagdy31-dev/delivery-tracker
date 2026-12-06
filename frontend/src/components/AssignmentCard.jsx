import { useEffect, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import StatusPill from './StatusPill.jsx'
import StatusTrack from './StatusTrack.jsx'
import { DELIVERY_WINDOWS, formatMoney } from '../utils/orderOptions.js'
import { NEXT_STEP, statusInfo } from '../utils/orderStatus.js'
import { formatAgo, formatDeliveryDay, formatPhone, orderLabel } from '../utils/format.js'

function Busy({ label }) {
  return (
    <>
      <LoaderCircle size={16} className="spin" aria-hidden="true" />
      {label}
    </>
  )
}

export default function AssignmentCard({ order, busy, onAccept, onDecline, onAdvance }) {
  const [confirming, setConfirming] = useState(null) // null | 'decline' | 'deliver'
  const confirmRef = useRef(null)
  const triggerRef = useRef(null)
  const wasConfirming = useRef(false)
  const slot = DELIVERY_WINDOWS.find((w) => w.id === order.delivery.window)
  const awaiting = order.assignment?.status === 'awaiting' && order.status === 'pending'
  const next = !awaiting && order.assignment?.status === 'accepted' ? NEXT_STEP[order.status] : null
  const last = order.statusHistory.at(-1)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
    else if (wasConfirming.current) triggerRef.current?.focus()
    wasConfirming.current = Boolean(confirming)
  }, [confirming])

  const wasBusy = useRef(false)
  useEffect(() => {
    if (wasBusy.current && !busy) setConfirming(null)
    wasBusy.current = Boolean(busy)
  }, [busy])

  let stamp
  if (awaiting) stamp = `Assigned ${formatAgo(order.assignment?.at ?? order.createdAt)}`
  else if (last && last.status !== 'pending') stamp = `${statusInfo(last.status).label} ${formatAgo(last.at)}`
  else stamp = `Accepted ${formatAgo(order.assignment?.at ?? order.createdAt)}`

  const confirmCopy = {
    decline: { text: `Decline ${orderLabel(order.id)}? It goes to another courier.`, action: 'Decline order', busyLabel: 'Declining…' },
    deliver: {
      text:
        order.collectAmount > 0
          ? `Deliver ${orderLabel(order.id)} to ${order.dropoff.name} and collect ${formatMoney(order.collectAmount)} EGP?`
          : `Deliver ${orderLabel(order.id)} to ${order.dropoff.name}? Nothing to collect.`,
      action: 'Yes, delivered',
      busyLabel: 'Saving…',
    },
  }[confirming]

  return (
    <article className={`assignment${awaiting ? ' is-awaiting' : ''}`} aria-labelledby={`a-${order.id}`}>
      <header className="assignment-head">
        <h3 id={`a-${order.id}`} className="order-id">
          {orderLabel(order.id)}
        </h3>
        <StatusPill status={order.status} />
        <span className="assignment-ago">{stamp}</span>
      </header>

      {next && (
        <div className="assignment-track">
          <StatusTrack order={order} />
        </div>
      )}

      <div className="assignment-body">
        <dl className="assignment-route">
          <div className="assignment-stop">
            <dt>Pick up from</dt>
            <dd>
              <span className="assignment-strong">{order.seller?.name ?? 'Seller'}</span>
              {order.seller?.phone && (
                <a className="details-phone" href={`tel:${order.seller.phone}`}>
                  {formatPhone(order.seller.phone)}
                </a>
              )}
              <span className="assignment-sub">
                {order.pickup.address}
              </span>
            </dd>
          </div>
          <div className="assignment-stop">
            <dt>Deliver to</dt>
            <dd>
              <span className="assignment-strong">{order.dropoff.name}</span>
              <a className="details-phone" href={`tel:${order.dropoff.phone}`}>
                {formatPhone(order.dropoff.phone)}
              </a>
              <span className="assignment-sub">
                {order.dropoff.address}
              </span>
            </dd>
          </div>
        </dl>

        <dl className="assignment-facts">
          <div>
            <dt>When</dt>
            <dd>
              {formatDeliveryDay(order.delivery.date)}
              <span className="assignment-sub figure">{slot?.range}</span>
            </dd>
          </div>
          <div>
            <dt>Package</dt>
            <dd>
              {order.package.description}
              {order.package.weightKg > 0 && <span className="assignment-sub">{order.package.weightKg} kg</span>}
            </dd>
          </div>
        </dl>

        <dl className="assignment-cash">
          <div>
            <dt>Collect at pickup</dt>
            <dd>
              {formatMoney(order.deliveryFee)} <span className="waybill-unit">EGP</span>
            </dd>
          </div>
          <div>
            <dt>Collect on delivery</dt>
            <dd>
              {order.collectAmount > 0 ? (
                <>
                  {formatMoney(order.collectAmount)} <span className="waybill-unit">EGP</span>
                </>
              ) : (
                <span className="assignment-sub">Nothing</span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      {confirming ? (
        <div
          className={`assignment-confirm${confirming === 'deliver' ? ' is-deliver' : ''}`}
          role="alertdialog"
          aria-labelledby={`confirm-${order.id}`}
          tabIndex={-1}
          ref={confirmRef}
          onKeyDown={(e) => e.key === 'Escape' && !busy && setConfirming(null)}
        >
          <p id={`confirm-${order.id}`}>{confirmCopy.text}</p>
          <div className="assignment-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setConfirming(null)} disabled={Boolean(busy)}>
              {confirming === 'decline' ? 'Keep it' : 'Not yet'}
            </button>
            <button
              type="button"
              className={confirming === 'decline' ? 'btn btn-danger' : 'btn btn-primary'}
              onClick={() => (confirming === 'decline' ? onDecline(order) : onAdvance(order, 'delivered'))}
              disabled={Boolean(busy)}
            >
              {busy ? <Busy label={confirmCopy.busyLabel} /> : confirmCopy.action}
            </button>
          </div>
        </div>
      ) : awaiting ? (
        <div className="assignment-actions">
          <button
            type="button"
            ref={triggerRef}
            className="btn btn-secondary"
            onClick={() => setConfirming('decline')}
            disabled={Boolean(busy)}
          >
            Decline
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onAccept(order)} disabled={Boolean(busy)}>
            {busy === 'accept' ? <Busy label="Accepting…" /> : 'Accept'}
          </button>
        </div>
      ) : next ? (
        <div className="assignment-actions">
          <button
            type="button"
            ref={triggerRef}
            className="btn btn-primary"
            onClick={() => (next.status === 'delivered' ? setConfirming('deliver') : onAdvance(order, next.status))}
            disabled={Boolean(busy)}
          >
            {busy === 'status' ? <Busy label="Saving…" /> : next.action}
          </button>
        </div>
      ) : null}
    </article>
  )
}
