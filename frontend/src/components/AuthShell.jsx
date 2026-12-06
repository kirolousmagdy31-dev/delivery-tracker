import BrandMark from './BrandMark.jsx'
import './AuthShell.css'

export default function AuthShell({ aside, center = false, children }) {
  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <div className="auth-column auth-topbar-inner">
          <BrandMark />
          {aside && <div className="auth-topbar-aside">{aside}</div>}
        </div>
      </header>
      <main className={`auth-column auth-main${center ? ' auth-main-center' : ''}`}>{children}</main>
    </div>
  )
}
