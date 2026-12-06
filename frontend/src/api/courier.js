import * as backend from './backend.js'

export const listAssignedOrders = (courierId) => backend.listAssignedOrders(courierId)

export const acceptOrder = (orderId) => backend.acceptOrder(orderId)

export const updateOrderStatus = (orderId, status) => backend.updateOrderStatus(orderId, status)

export const declineOrder = (orderId) => backend.declineOrder(orderId)
