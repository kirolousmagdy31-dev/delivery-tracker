import { validatePhone } from './validation.js'
import { DELIVERY_WINDOWS, MAX_COLLECT, MAX_WEIGHT_KG, deliveryDates } from './orderOptions.js'

function validateName(value) {
  const name = String(value ?? '').trim()
  if (!name) return 'Enter the customer’s name.'
  if (name.length < 2) return 'Name must be at least 2 characters.'
  if (name.length > 100) return 'Name must be 100 characters or fewer.'
  return ''
}

function validateAddress(value) {
  const address = String(value ?? '').trim()
  if (!address) return 'Enter the full address.'
  if (address.length < 8) return 'Add more detail: street, building, area and city.'
  if (address.length > 255) return 'Keep the address under 255 characters.'
  return ''
}

export function parseAmount(value) {
  const text = String(value ?? '').trim().replace(/,/g, '')
  return text === '' ? 0 : Number(text)
}

export function validateOrder(values, today = new Date()) {
  const errors = {
    pickupAddress: validateAddress(values.pickupAddress),
    dropoffName: validateName(values.dropoffName),
    dropoffPhone: validatePhone(values.dropoffPhone ?? '').replace('your mobile', 'the customer’s mobile'),
    dropoffAddress: validateAddress(values.dropoffAddress),
    description: '',
    weight: '',
    collect: '',
    deliveryDate: '',
    deliveryWindow: '',
  }

  const description = String(values.description ?? '').trim()
  if (!description) errors.description = 'Say what’s inside, for example “2 cotton shirts”.'
  else if (description.length > 120) errors.description = 'Keep the description under 120 characters.'

  const weightText = String(values.weight ?? '').trim()
  const weight = Number(weightText)
  if (!weightText) errors.weight = 'Enter the weight in kg.'
  else if (!Number.isFinite(weight) || weight <= 0) errors.weight = 'Enter a weight above 0 kg.'
  else if (weight > MAX_WEIGHT_KG) errors.weight = `We carry parcels up to ${MAX_WEIGHT_KG} kg.`

  const collect = parseAmount(values.collect)
  if (!Number.isFinite(collect) || collect < 0) errors.collect = 'Enter an amount in EGP, or leave it empty.'
  else if (collect > MAX_COLLECT) errors.collect = `Couriers can collect up to ${MAX_COLLECT.toLocaleString('en-US')} EGP.`
  else if (Math.round(collect * 100) !== collect * 100) errors.collect = 'Use at most two decimal places.'

  if (!values.deliveryDate) errors.deliveryDate = 'Choose a delivery day.'
  else if (!deliveryDates(today).some((d) => d.id === values.deliveryDate))
    errors.deliveryDate = 'Choose a day between tomorrow and a week from now.'

  if (!DELIVERY_WINDOWS.some((w) => w.id === values.deliveryWindow)) errors.deliveryWindow = 'Choose a time window.'

  return errors
}
