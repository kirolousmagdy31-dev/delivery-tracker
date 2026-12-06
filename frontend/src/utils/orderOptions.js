export const WEIGHT_BANDS = [
  { maxKg: 2, fee: 60 },
  { maxKg: 10, fee: 75 },
  { maxKg: 30, fee: 95 },
]
export const MAX_WEIGHT_KG = WEIGHT_BANDS.at(-1).maxKg

export const DELIVERY_WINDOWS = [
  { id: 'morning', label: 'Morning', range: '09:00–12:00', start: '09:00' },
  { id: 'afternoon', label: 'Afternoon', range: '12:00–16:00', start: '12:00' },
  { id: 'evening', label: 'Evening', range: '16:00–20:00', start: '16:00' },
]

export const MAX_COLLECT = 50000

export function deliveryDates(from = new Date(), days = 7) {
  const dates = []
  for (let i = 1; i <= days; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)
    dates.push({
      id: toIsoDate(d),
      weekday: d.toLocaleDateString('en-GB', { weekday: 'short' }),
      day: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    })
  }
  return dates
}

export function toIsoDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDeliveryDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}

export function quoteFee({ weight }) {
  const kg = Number(String(weight ?? '').trim())
  if (!String(weight ?? '').trim() || !Number.isFinite(kg) || kg <= 0) return null
  const band = WEIGHT_BANDS.find((b) => kg <= b.maxKg)
  if (!band) return null
  const lines = [{ id: 'base', label: `Parcel up to ${band.maxKg} kg`, amount: band.fee }]
  return { lines, total: band.fee }
}

const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export function formatMoney(amount) {
  return money.format(amount)
}
