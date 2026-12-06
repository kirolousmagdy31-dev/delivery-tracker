import { useCallback, useMemo, useState } from 'react'
import { AuthContext } from './auth-context.js'
import { login as loginRequest } from '../api/auth.js'
import { clearSession, loadSession, saveSession } from '../api/session.js'

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession)

  const login = useCallback(async (credentials, { remember = false } = {}) => {
    const { token, user } = await loginRequest(credentials)
    const next = { token, user }
    saveSession(next, remember)
    setSession(next)
    return user
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const value = useMemo(
    () => ({ user: session?.user ?? null, token: session?.token ?? null, login, logout }),
    [session, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
