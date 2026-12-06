import { DELIVERY_WINDOWS, formatDeliveryDate, formatMoney, quoteFee } from '../utils/orderOptions.js'
import { parseAmount } from '../utils/orderValidation.js'
import { normalizePhone } from '../utils/validation.js'
import './SenderLabel.css'

const dash = <span className="is-empty">—</span>

function formatPhone(raw) {
  const digits = normalizePhone(raw ?? '').replace(/\D/g, '')
  if (digits.length !== 11) return ''
  return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`
}

export default function Waybill({ values, sender }) {
  const slot = DELIVERY_WINDOWS.find((w) => w.id === values.deliveryWindow)
  const quote = quoteFee(values)
  const collect = parseAmount(values.collect)
  const collectAmount = Number.isFinite(collect) && collect > 0 ? collect : 0
  const phone = formatPhone(values.dropoffPhone)

  return (
    <figure className="sender-label waybill" aria-label="Order preview">
      <div className="sender-label-head">
        <span className="sender-label-brand">
          Shipr
        </span>
        <span className="waybill-status">New order</span>
      </div>

      <dl className="sender-label-body">
        <div className="sender-label-row">
          <dt>From</dt>
          <dd>
            <span className="waybill-strong">{sender.name}</span>
            <span className="waybill-sub">
              {values.pickupAddress.trim() || 'Pickup address'}
            </span>
          </dd>
        </div>
        <div className="sender-label-row">
          <dt>To</dt>
          <dd>
            <span className={values.dropoffName.trim() ? 'waybill-strong' : 'waybill-strong is-empty'}>
              {values.dropoffName.trim() || 'Customer name'}
            </span>
            {phone && <span className="waybill-sub waybill-mono">{phone}</span>}
            <span className="waybill-sub">
              {values.dropoffAddress.trim() || 'Drop-off address'}
            </span>
          </dd>
        </div>
        <div className="sender-label-row">
          <dt>Package</dt>
          <dd>
            {values.description.trim() || values.weight.trim() ? (
              <>
                <span>{values.description.trim() || 'No description yet'}</span>
                {values.weight.trim() && <span className="waybill-sub">{values.weight.trim()} kg</span>}
              </>
            ) : (
              dash
            )}
          </dd>
        </div>
        <div className="sender-label-row">
          <dt>Deliver</dt>
          <dd>
            {values.deliveryDate ? (
              <>
                <span>{formatDeliveryDate(values.deliveryDate)}</span>
                {slot && <span className="waybill-sub waybill-mono">{slot.range}</span>}
              </>
            ) : (
              dash
            )}
          </dd>
        </div>
        <div className="sender-label-row">
          <dt>Collect</dt>
          <dd className="waybill-amount">
            {Number.isFinite(collect) && collect > 0 ? (
              <>
                {formatMoney(collect)} <span className="waybill-unit">EGP</span>
              </>
            ) : (
              <span className="waybill-sub">Nothing to collect</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="waybill-fee" aria-live="polite">
        {quote ? (
          <>
            {quote.lines.map((line) => (
              <div key={line.id} className="waybill-fee-line">
                <span>{line.label}</span>
                <span className="waybill-figure">{formatMoney(line.amount)}</span>
              </div>
            ))}
            <div className="waybill-fee-line waybill-fee-total">
              <span>Delivery fee, paid at pickup</span>
              <span className="waybill-figure">
                {formatMoney(quote.total)} <span className="waybill-unit">EGP</span>
              </span>
            </div>
            <div className="waybill-fee-line">
              <span>Collect from customer</span>
              <span className="waybill-figure">{formatMoney(collectAmount)}</span>
            </div>
            <div className="waybill-fee-line waybill-grand-total">
              <span>Total</span>
              <span className="waybill-figure">
                {formatMoney(quote.total + collectAmount)} <span className="waybill-unit">EGP</span>
              </span>
            </div>
          </>
        ) : (
          <div className="waybill-fee-line">
            <span>Delivery fee</span>
            <span className="waybill-sub">Enter the weight</span>
          </div>
        )}
      </div>
    </figure>
  )
}
