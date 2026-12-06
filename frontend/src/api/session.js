const SESSION_KEY = 'shipr.session'

function safeRead(storage) {
  try {
    return JSON.parse(storage.getItem(SESSION_KEY))
  } catch {
    return null
  }
}

export function loadSession() {
  return safeRead(localStorage) ?? safeRead(sessionStorage)
}

export function saveSession(session, remember) {
  clearSession()
  const storage = remember ? localStorage : sessionStorage
  storage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
}
