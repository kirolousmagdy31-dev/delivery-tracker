import * as backend from './backend.js'

export const listAllOrders = () => backend.listAllOrders()

export const updateStatus = (orderId, status) => backend.adminUpdateStatus(orderId, status)

export const listAssignments = () => backend.listAssignments()

export const reassignOrder = (orderId, courierId) => backend.reassignOrder(orderId, courierId)

export const deleteOrder = (orderId) => backend.deleteOrder(orderId)
