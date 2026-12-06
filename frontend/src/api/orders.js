import * as backend from './backend.js'

export const createOrder = (values) => backend.createOrder(values)

export const getOrder = (id) => backend.getOrder(id)

export const cancelOrder = (id) => backend.cancelOrder(id)

export const listMyOrders = () => backend.listMyOrders()
