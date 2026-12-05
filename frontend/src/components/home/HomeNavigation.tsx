import { Link } from 'react-router-dom'
import { Brand } from '../Brand'
import { getStoredUser } from '../../services/auth'
import { authUrl } from '../../services/navigation'
import { HomeIcon } from './HomeIcon'
import { AppNavbar, tutorDestination } from '../AppNavbar'

export { tutorDestination } from '../AppNavbar'

export function HomeNavbar() {
  return <AppNavbar variant="marketing" />
}

export function HomeFooter() {
  const user = getStoredUser()
  const studentDashboard = user ? '/bookings' : authUrl('/bookings')
  const tutorStudio = user?.role === 'TUTOR' ? '/tutor/setup' : user ? '/#faq-tutors' : authUrl('/tutor/setup')
  const availability = user?.role === 'TUTOR' ? '/tutor/availability' : user ? '/#faq-tutors' : authUrl('/tutor/availability')
  const groups = [
    { title: 'About SkillBook', links: [
      ['Our approach', '/#our-approach'], ['How it works', '/#how-it-works'], ['Explore subjects', '/#subjects'], ['Frequently asked questions', '/#faq'],
    ] },
    { title: 'For students', links: [
      ['Find tutors', '/discover'], ['Book a lesson', '/discover'], ['Schedule a consultation', '/#faq-consultations'], ['My lessons', studentDashboard], ['Create an account', user ? '/account' : '/register'],
    ] },
    { title: 'For tutors', links: [
      ['Become a tutor', tutorDestination(user)], ['Tutor studio', tutorStudio], ['Manage availability', availability], ['How teaching works', '/#faq-tutors'],
    ] },
    { title: 'Help & resources', links: [
      ['Getting started', '/#how-it-works'], ['Messaging & calls', '/#faq-messaging'], ['Payment information', '/#faq-payments'], ['My account', user ? '/account' : authUrl('/account')],
    ] },
  ]

  return (
    <footer className="home-footer">
      <div className="home-container">
        <div className="home-footer-columns">
          {groups.map(group => <nav key={group.title} aria-label={group.title}>
            <h2>{group.title}</h2>
            <ul>{group.links.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}</ul>
          </nav>)}
        </div>
        <div className="home-footer-signoff">
          <div><Brand /><p>A little learning. A world of possibility.</p></div>
          <a className="home-back-top" href="#top">Back to top <HomeIcon name="up" /></a>
        </div>
        <div className="home-footer-bottom">
          <p>© {new Date().getFullYear()} SkillBook. All rights reserved.</p>
          <p>Made for the way you learn.</p>
        </div>
      </div>
    </footer>
  )
}
