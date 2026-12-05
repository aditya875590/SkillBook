import { useLayoutEffect, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AppNavbar } from './AppNavbar'

export function AppShell({ children, photoVersion = 0, wide = false }: { children: ReactNode; photoVersion?: number; wide?: boolean }) {
  const { pathname, hash } = useLocation()
  useLayoutEffect(() => {
    if (!hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    else document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [pathname, hash])

  return <div className={`site app-site ${pathname === '/inbox' ? 'messaging-site' : ''}`}>
    <a href="#main-content" className="skip-link">Skip to content</a>
    <AppNavbar photoVersion={photoVersion} />
    <main id="main-content" tabIndex={-1} className={`site-main app-main ${wide ? 'app-main-wide' : ''}`}>{children}</main>
    <footer className="app-footer"><span>© {new Date().getFullYear()} SkillBook</span><span>One-to-one learning. Real connection.</span><Link to="/#faq">Help & FAQs</Link></footer>
  </div>
}

export default AppShell
