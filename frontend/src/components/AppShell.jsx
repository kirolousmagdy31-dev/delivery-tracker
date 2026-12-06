import { NavLink, useNavigate } from 'react-router-dom'
import BrandMark from './BrandMark.jsx'
import useAuth from '../context/useAuth.js'
import { NAV_LINKS } from '../utils/roles.js'
import './AuthShell.css'
import './AppShell.css'

export default function AppShell({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <div className="auth-column auth-topbar-inner">
          <div className="app-topbar-left">
            <BrandMark />
            <nav className="app-nav" aria-label="Main">
              {(NAV_LINKS[user.role] ?? NAV_LINKS.user).map((link) => (
                <NavLink key={link.to} to={link.to} end={link.end} aria-label={link.short ? link.label : undefined}>
                  {link.short ? (
                    <>
                      <span className="nav-long">{link.label}</span>
                      <span className="nav-short" aria-hidden="true">
                        {link.short}
                      </span>
                    </>
                  ) : (
                    link.label
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="auth-topbar-aside">
            <span className="app-user">{user.name}</span>
            <button type="button" className="link-button" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="auth-column app-main">{children}</main>
    </div>
  )
}
