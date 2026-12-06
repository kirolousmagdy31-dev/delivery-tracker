import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../context/useAuth.js'
import { homeFor } from '../utils/roles.js'

export function RequireAuth({ roles, children }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return children
}

export function GuestOnly({ children }) {
  const { user } = useAuth()
  if (user) return <Navigate to={homeFor(user.role)} replace />
  return children
}

export function RoleHome() {
  const { user } = useAuth()
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />
}
