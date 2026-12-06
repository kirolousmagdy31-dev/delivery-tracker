import * as backend from './backend.js'
import { normalizePhone } from '../utils/validation.js'

export async function register({ name, email, phone, password }) {
  const payload = { name: name.trim(), email: email.trim().toLowerCase(), phone: normalizePhone(phone), password }
  return backend.register(payload)
}

export async function login({ email, password }) {
  const payload = { email: email.trim().toLowerCase(), password }
  return backend.login(payload)
}
