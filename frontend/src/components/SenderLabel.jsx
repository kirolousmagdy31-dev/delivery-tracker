import { useMemo } from 'react'
import { normalizePhone } from '../utils/validation.js'
import './SenderLabel.css'

function hashString(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function barcodeBars(seed, count = 46) {
  const bars = []
  let x = 0
  let s = seed || 1
  for (let i = 0; i < count; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0
    const width = 1 + (s % 3)
    const gap = 1 + ((s >> 8) % 2)
    bars.push({ x, width })
    x += width + gap
  }
  return { bars, total: x }
}

function formatPhone(raw) {
  const digits = normalizePhone(raw).replace(/\D/g, '').slice(0, 11)
  if (!digits) return ''
  return [digits.slice(0, 3), digits.slice(3, 7), digits.slice(7)].filter(Boolean).join(' ')
}

export default function SenderLabel({ name, phone, email }) {
  const seed = hashString((email || '').trim().toLowerCase() || 'shipr')
  const { bars, total } = useMemo(() => barcodeBars(seed), [seed])
  const senderCode = `SHP-${String(seed % 100000000).padStart(8, '0')}`
  const displayName = name.trim()
  const displayPhone = formatPhone(phone)

  return (
    <figure className="sender-label" aria-label="Preview of your sender label">
      <div className="sender-label-head">
        <span className="sender-label-brand">
          Shipr
        </span>
        <span className="sender-label-code">{senderCode}</span>
      </div>

      <dl className="sender-label-body">
        <div className="sender-label-row">
          <dt>From</dt>
          <dd className={displayName ? 'sender-label-name' : 'sender-label-name is-empty'}>
            {displayName || 'Your name or shop name'}
          </dd>
        </div>
        <div className="sender-label-row">
          <dt>Courier calls</dt>
          <dd className={displayPhone ? 'sender-label-phone' : 'sender-label-phone is-empty'}>
            {displayPhone || '01X XXXX XXXX'}
          </dd>
        </div>
        <div className="sender-label-row">
          <dt>To</dt>
          <dd className="sender-label-to">Your customer’s name and address, added with each order</dd>
        </div>
      </dl>

      <div className="sender-label-foot">
        <svg
          className="sender-label-barcode"
          viewBox={`0 0 ${total} 40`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          {bars.map((bar) => (
            <rect key={bar.x} x={bar.x} y="0" width={bar.width} height="40" fill="currentColor" />
          ))}
        </svg>
        <span className="sender-label-cod">
          Delivery fee
          <br />
          paid at pickup
        </span>
      </div>
    </figure>
  )
}
