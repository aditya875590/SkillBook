import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Brand } from './Brand'
import { NotificationBell } from './NotificationBell'
import { Avatar } from './ui/Avatar'
import { HomeIcon } from './home/HomeIcon'
import { clearSession, getStoredUser } from '../services/auth'
import { listRequests } from '../services/requests'
import { subscribeLive } from '../services/realtime'
import type { User } from '../types'

export function tutorDestination(user: User | null) {
  if (!user) return '/register?returnTo=%2Fbecome-teacher'
  return user.role === 'TUTOR' ? '/tutor/setup' : user.role === 'ADMIN' ? '/admin/teacher-applications' : '/become-teacher'
}

export function AppNavbar({ variant = 'default', photoVersion = 0 }: { variant?: 'default' | 'marketing'; photoVersion?: number }) {
  const user = getStoredUser()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [requests, setRequests] = useState(0)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const account = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLButtonElement>(null)
  const dashboard = user?.role === 'ADMIN' ? '/admin/accounts' : user?.role === 'TUTOR' ? '/tutor/setup' : '/bookings'

  useEffect(() => { setMobileOpen(false); setAccountOpen(false) }, [location.pathname, location.search, location.hash])
  useEffect(() => {
    if (user?.role !== 'TUTOR') return
    let active = true
    const refresh = () => listRequests().then(rows => {
      if (active) setRequests(rows.filter(row => !row.request.seen && row.request.state === 'PENDING').length)
    }).catch(() => {})
    void refresh()
    const off = subscribeLive(event => { if (['request', 'connected'].includes(event.type)) void refresh() })
    return () => { active = false; off() }
  }, [user?.id, user?.role])
  useEffect(() => {
    if (!accountOpen) return
    const outside = (event: PointerEvent) => {
      if (!account.current?.contains(event.target as Node)) setAccountOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [accountOpen])

  const links = !user ? [
    ['/discover', 'Find tutors'], ['/#subjects', 'Explore subjects'],
    [tutorDestination(user), 'Become a tutor'], ['/#how-it-works', 'How it works'],
  ] : user.role === 'TUTOR' ? [
    ['/tutor/setup', 'Dashboard'], ['/bookings', 'Bookings'], ['/inbox', 'Messages'], ['/tutor/availability', 'Availability'],
  ] : user.role === 'ADMIN' ? [
    ['/admin/accounts', 'Manage accounts'], ['/discover', 'Find tutors'],
  ] : [
    ['/discover', 'Find tutors'], ['/bookings', 'My lessons'], ['/inbox', 'Messages'], ['/account#saved-tutors', 'Saved tutors'],
  ]
  const renderLinks = () => links.map(([to, label]) => <Link key={to} to={to}
    aria-current={location.pathname + location.hash === to ? 'page' : undefined}
    onClick={() => setMobileOpen(false)}>
    {label}{to === '/inbox' && requests > 0 && <span className="unread-badge" aria-label={`${requests} unread requests`}>{requests}</span>}
  </Link>)
  const signOut = async () => {
    setSigningOut(true); setError('')
    try { await clearSession(); navigate('/login', { replace: true }) }
    catch { setError('Could not sign out. Please try again.') }
    finally { setSigningOut(false) }
  }

  return <header className={`app-navbar ${variant === 'marketing' ? 'app-navbar-pink' : ''}`} onKeyDown={event => {
    if (event.key === 'Escape') {
      if (accountOpen) { setAccountOpen(false); account.current?.querySelector('button')?.focus() }
      else if (mobileOpen) { setMobileOpen(false); menu.current?.focus() }
    }
  }}>
    <div className="app-nav-inner">
      <Brand />
      <nav className="app-nav-links" aria-label="Main navigation">{renderLinks()}</nav>
      <div className="app-nav-controls">
        <Link className="app-help sb-icon-button" to="/#faq" aria-label="Help and frequently asked questions"><HomeIcon name="help" /></Link>
        {user ? <>
          <NotificationBell />
          <div ref={account} className="app-account">
            <button className="app-account-trigger" aria-label="Open account menu" aria-expanded={accountOpen} aria-controls="account-navigation" onClick={() => setAccountOpen(!accountOpen)}>
              <Avatar name={user.name} userId={user.id} version={photoVersion} size="sm" /><HomeIcon name="down" />
            </button>
            {accountOpen && <nav className="app-account-menu" id="account-navigation" aria-label="Account navigation">
              <div><strong>{user.name}</strong><span>{user.role.toLowerCase()} account</span></div>
              <Link to="/account">My account</Link>
              <Link to={dashboard}>Dashboard</Link>
              {user.role === 'TUTOR' && <Link to="/inbox?tab=requests">Student requests</Link>}
              <Link to="/#faq">Help & FAQs</Link>
              <button onClick={signOut} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
              {error && <p role="alert">{error}</p>}
            </nav>}
          </div>
        </> : <Link className="app-login" to="/login">Log in <HomeIcon name="arrow" /></Link>}
        <button ref={menu} className="app-menu-toggle sb-icon-button" aria-label={mobileOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileOpen} aria-controls="app-mobile-navigation" onClick={() => setMobileOpen(!mobileOpen)}><HomeIcon name={mobileOpen ? 'close' : 'menu'} /></button>
      </div>
    </div>
    {mobileOpen && <nav className="app-mobile-nav" id="app-mobile-navigation" aria-label="Mobile navigation">
      {renderLinks()}<Link to="/#faq">Help & FAQs</Link>
    </nav>}
  </header>
}
