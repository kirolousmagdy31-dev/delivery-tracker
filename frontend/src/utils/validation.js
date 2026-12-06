const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^01[0125]\d{8}$/

export function normalizePhone(value) {
  let digits = value.replace(/[\s\-()]/g, '')
  if (digits.startsWith('+20')) digits = '0' + digits.slice(3)
  else if (digits.startsWith('0020')) digits = '0' + digits.slice(4)
  return digits
}

export function validateName(value) {
  const name = value.trim()
  if (!name) return 'Enter your name or your business name.'
  if (name.length < 2) return 'Name must be at least 2 characters.'
  if (name.length > 60) return 'Name must be 60 characters or fewer.'
  return ''
}

export function validateEmail(value) {
  const email = value.trim()
  if (!email) return 'Enter your email address.'
  if (!EMAIL_RE.test(email)) return 'Enter an email address like sara.hassan@gmail.com.'
  return ''
}

export function validatePhone(value) {
  if (!value.trim()) return 'Enter your mobile number.'
  const phone = normalizePhone(value)
  if (!/^\d+$/.test(phone)) return 'Use digits only, for example 010 1234 5678.'
  if (!PHONE_RE.test(phone)) return 'Enter an 11-digit Egyptian mobile number starting with 010, 011, 012 or 015.'
  return ''
}

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { id: 'letter', label: 'A letter', test: (v) => /[A-Za-z]/.test(v) },
  { id: 'digit', label: 'A number', test: (v) => /\d/.test(v) },
]

export function validatePassword(value) {
  if (!value) return 'Create a password.'
  const missing = PASSWORD_RULES.filter((rule) => !rule.test(value))
  if (missing.length) return `Password needs: ${missing.map((r) => r.label.toLowerCase()).join(', ')}.`
  return ''
}

export function validateConfirm(value, password) {
  if (!value) return 'Type your password again.'
  if (value !== password) return "Passwords don't match."
  return ''
}

export function validateLogin(values) {
  return {
    email: validateEmail(values.email),
    password: values.password ? '' : 'Enter your password.',
  }
}

export function validateRegistration(values) {
  return {
    name: validateName(values.name),
    email: validateEmail(values.email),
    phone: validatePhone(values.phone),
    password: validatePassword(values.password),
    confirm: validateConfirm(values.confirm, values.password),
  }
}
