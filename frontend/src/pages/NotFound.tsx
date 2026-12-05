import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { Icon } from '../components/ui/Icon'

export default function NotFound() {
  return <AppShell><section className="sb-empty not-found"><Icon name="book" /><p className="eyebrow">404 · A page not in this chapter</p><h1>Let’s get you back on track.</h1><p>This page doesn’t exist, but your next learning opportunity is still out there.</p><Link className="sb-link-button" to="/discover">Find a tutor</Link><Link className="sb-link-button sb-link-secondary" to="/">Back to SkillBook</Link></section></AppShell>
}
