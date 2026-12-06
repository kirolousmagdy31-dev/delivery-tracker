export const ORDER_STATUSES = [
  { id: 'pending', label: 'Pending', tone: 'warning', hint: 'Waiting for a courier' },
  { id: 'picked_up', label: 'Picked up', tone: 'neutral', hint: 'With the courier' },
  { id: 'in_transit', label: 'In transit', tone: 'info', hint: 'On the way to your customer' },
  { id: 'delivered', label: 'Delivered', tone: 'positive', hint: 'Your customer has it' },
  { id: 'cancelled', label: 'Cancelled', tone: 'muted', hint: 'Won’t be delivered' },
]

const BY_ID = Object.fromEntries(ORDER_STATUSES.map((s) => [s.id, s]))

export const NEXT_STEP = {
  pending: { status: 'picked_up', action: 'Mark picked up' },
  picked_up: { status: 'in_transit', action: 'Mark in transit' },
  in_transit: { status: 'delivered', action: 'Mark delivered' },
}

export function statusInfo(id) {
  return BY_ID[id] ?? { id, label: id, tone: 'neutral', hint: '' }
}
