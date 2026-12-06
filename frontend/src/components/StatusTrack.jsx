import { ORDER_STATUSES } from '../utils/orderStatus.js'

const FLOW = ORDER_STATUSES.filter((s) => s.id !== 'cancelled')

function formatStamp(iso) {
  const date = new Date(iso)
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export default function StatusTrack({ order }) {
  const reachedAt = {}
  for (const entry of order.statusHistory) reachedAt[entry.status] = entry.at
  const cancelled = order.status === 'cancelled'
  const currentIndex = FLOW.findIndex((s) => s.id === order.status)
  const stops = cancelled ? FLOW.filter((s) => s.id in reachedAt) : FLOW

  return (
    <ol
      className={`status-track${cancelled ? ' is-cancelled' : ''}`}
      style={{ '--stops': stops.length + (cancelled ? 1 : 0) }}
      aria-label="Order progress"
    >
      {stops.map((step, index) => {
        const reached = step.id in reachedAt
        const current = !cancelled && index === currentIndex
        return (
          <li
            key={step.id}
            className={`status-stop${reached ? ' is-reached' : ''}${current ? ' is-current' : ''}`}
            aria-current={current ? 'step' : undefined}
          >
            <span className="status-stop-dot" aria-hidden="true" />
            <span className="status-stop-label">{step.label}</span>
            <span className="status-stop-time">
              {reached ? (
                reachedAt[step.id] && formatStamp(reachedAt[step.id])
              ) : (
                <span className="visually-hidden">Not yet</span>
              )}
            </span>
          </li>
        )
      })}
      {cancelled && (
        <li className="status-stop is-reached is-current is-cancel" aria-current="step">
          <span className="status-stop-dot" aria-hidden="true" />
          <span className="status-stop-label">Cancelled</span>
          <span className="status-stop-time">{formatStamp(reachedAt.cancelled ?? order.createdAt)}</span>
        </li>
      )}
    </ol>
  )
}
