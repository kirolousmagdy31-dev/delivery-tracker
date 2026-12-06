import client, { toApiError } from './client.js'
import { DELIVERY_WINDOWS, quoteFee } from '../utils/orderOptions.js'
import { parseAmount } from '../utils/orderValidation.js'
import { normalizePhone } from '../utils/validation.js'
import { orderLabel } from '../utils/format.js'

async function request(promise) {
  try {
    const { data } = await promise
    return data
  } catch (error) {
    throw toApiError(error)
  }
}

const enc = encodeURIComponent

const PAGE_STATUS = {
  pending: 'pending',
  assigned: 'pending',
  accepted: 'pending',
  picked_up: 'picked_up',
  in_transit: 'in_transit',
  delivered: 'delivered',
  cancelled: 'cancelled',
}
const FLOW = ['pending', 'picked_up', 'in_transit', 'delivered']
const OPEN = ['pending', 'assigned', 'accepted', 'picked_up', 'in_transit']

const WEIGHT_SUFFIX = /^(.*?)\s*\((\d+(?:\.\d+)?)\s*kg\)\s*$/i

function splitPackage(details = '') {
  const match = details.match(WEIGHT_SUFFIX)
  return match ? { description: match[1], weightKg: Number(match[2]) } : { description: details, weightKg: null }
}

function splitDelivery(deliveryTime = '') {
  const date = deliveryTime.slice(0, 10)
  const time = deliveryTime.slice(11, 16)
  const slot =
    DELIVERY_WINDOWS.find((w) => w.start === time) ??
    (time < '12:00' ? DELIVERY_WINDOWS[0] : time < '16:00' ? DELIVERY_WINDOWS[1] : DELIVERY_WINDOWS[2])
  return { date, window: slot.id }
}

function statusHistory(order, status) {
  if (order.history?.length) {
    return order.history
      .filter((h) => FLOW.includes(h.status) || h.status === 'cancelled')
      .map((h) => ({ status: h.status, at: h.at, by: String(h.changed_by) }))
  }
  const entries = [{ status: 'pending', at: order.created_at }]
  if (status === 'cancelled') entries.push({ status: 'cancelled', at: order.updated_at })
  else {
    const reached = FLOW.indexOf(status)
    for (let i = 1; i <= reached; i++) entries.push({ status: FLOW[i], at: i === reached ? order.updated_at : null })
  }
  return entries
}

function assignment(order) {
  if (!order.courier) return null
  const answered = order.history?.findLast((h) => h.status === 'assigned' || h.status === 'accepted')
  return {
    status: order.status === 'assigned' ? 'awaiting' : 'accepted',
    at: answered?.at ?? order.updated_at,
  }
}

export function fromApiOrder(order) {
  const status = PAGE_STATUS[order.status] ?? order.status
  return {
    id: String(order.id),
    userId: String(order.user_id),
    seller: order.seller ?? null,
    status,
    pickup: { address: order.pickup_location },
    dropoff: { name: order.customer_name, phone: order.customer_phone, address: order.dropoff_location },
    package: splitPackage(order.package_details),
    delivery: splitDelivery(order.delivery_time),
    collectAmount: Number(order.collect_amount ?? 0),
    deliveryFee: Number(order.delivery_fee ?? 0),
    courier: order.courier ? { ...order.courier, id: String(order.courier.id) } : null,
    assignment: assignment(order),
    statusHistory: statusHistory(order, status),
    createdAt: order.created_at,
    cancellable: order.status === 'pending',
    backendStatus: order.status,
  }
}

function toApiOrder(values) {
  const slot = DELIVERY_WINDOWS.find((w) => w.id === values.deliveryWindow)
  return {
    pickup_location: values.pickupAddress.trim(),
    dropoff_location: values.dropoffAddress.trim(),
    customer_name: values.dropoffName.trim(),
    customer_phone: normalizePhone(values.dropoffPhone),
    package_details: `${values.description.trim()} (${Number(values.weight)} kg)`,
    delivery_time: `${values.deliveryDate}T${slot.start}`,
    delivery_fee: quoteFee(values).total,
    collect_amount: parseAmount(values.collect),
  }
}

const many = (orders) => ({ orders: (orders ?? []).map(fromApiOrder) })
const one = (order) => ({ order: fromApiOrder(order) })

function withField(error, fields) {
  const lower = error.message.toLowerCase()
  const hit = Object.entries(fields).find(([key]) => lower.includes(key))
  return hit ? { ...error, field: hit[1] } : error
}

export async function register(payload) {
  try {
    return { user: await request(client.post('/auth/register', payload)) }
  } catch (error) {
    if (error.status === 409) {
      throw { ...error, field: 'email', message: 'An account with this email already exists. Log in instead.' }
    }
    throw withField(error, { name: 'name', email: 'email', phone: 'phone', password: 'password' })
  }
}

export async function login(payload) {
  try {
    const data = await request(client.post('/auth/login', payload))
    return { token: data.token, user: { ...data.user, id: String(data.user.id) } }
  } catch (error) {
    if (error.status === 401) throw { ...error, message: 'Email or password is incorrect.' }
    throw error
  }
}

export async function createOrder(values) {
  try {
    return one(await request(client.post('/orders', toApiOrder(values))))
  } catch (error) {
    throw withField(error, {
      customer_name: 'dropoffName',
      customer_phone: 'dropoffPhone',
      delivery_time: 'deliveryDate',
      collect_amount: 'collect',
    })
  }
}

export const listMyOrders = async () => many(await request(client.get('/orders/my')))

export async function getOrder(id) {
  try {
    return one(await request(client.get(`/orders/${enc(id)}`)))
  } catch (error) {
    if (error.status === 403 || error.status === 404 || error.status === 400) {
      throw { status: 404, message: `We couldn’t find order ${orderLabel(id)}.` }
    }
    throw error
  }
}

export const cancelOrder = async (id) => one(await request(client.patch(`/orders/${enc(id)}/cancel`)))

export const listAssignedOrders = async (courierId) =>
  many(await request(client.get(`/couriers/${enc(courierId)}/orders`)))

export const acceptOrder = async (id) => one(await request(client.post(`/courier/orders/${enc(id)}/accept`)))

export const declineOrder = async (id) => ({
  ...one(await request(client.post(`/courier/orders/${enc(id)}/decline`))),
  reassigned: false,
})

export const updateOrderStatus = async (id, status) =>
  one(await request(client.patch(`/courier/orders/${enc(id)}/status`, { status })))

export const listAllOrders = async () => many(await request(client.get('/admin/orders')))

export const adminUpdateStatus = async (id, status) =>
  one(await request(client.put(`/admin/orders/${enc(id)}`, { status })))

export async function deleteOrder(id) {
  await request(client.delete(`/admin/orders/${enc(id)}`))
  return { id }
}

export async function listAssignments() {
  const [orders, couriers] = await Promise.all([
    request(client.get('/admin/assignments')),
    request(client.get('/users/couriers')),
  ])
  return {
    couriers: couriers.map((c) => ({ id: String(c.id), name: c.name, phone: c.phone })),
    orders: orders.filter((o) => OPEN.includes(o.status)).map(fromApiOrder),
  }
}

export const reassignOrder = async (id, courierId) =>
  one(await request(client.put(`/admin/orders/${enc(id)}/assign`, { courier_id: Number(courierId) })))
