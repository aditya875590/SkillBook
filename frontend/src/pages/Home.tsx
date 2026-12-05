import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { HomeNavbar, HomeFooter } from '../components/home/HomeNavigation'
import { HeroSection, LearningBenefits, HowItWorks, BecomeTutorSection, FAQSection } from '../components/home/HomeSections'
import { SubjectGrid, PlatformFeatures } from '../components/home/SubjectGrid'
import '../styles/home.css'

export default function Home() {
  const { hash } = useLocation()

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'SkillBook — Find your tutor. Make real progress.'
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const revealSection = () => {
      const target = document.getElementById(window.location.hash.slice(1))
      if (target instanceof HTMLDetailsElement) target.open = true
      target?.scrollIntoView()
    }
    if (hash) revealSection()
    else window.scrollTo({ top: 0, behavior: 'instant' })
    window.addEventListener('hashchange', revealSection)
    return () => window.removeEventListener('hashchange', revealSection)
  }, [hash])

  return (
    <div className="home-page" id="top">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <HomeNavbar />
      <main id="main-content" tabIndex={-1}>
        <HeroSection />
        <PlatformFeatures />
        <SubjectGrid />
        <LearningBenefits />
        <HowItWorks />
        <section className="home-promo" aria-labelledby="promo-heading">
          <div className="home-container">
            <h2 id="promo-heading">Big goals. Small steps.<br />Real progress.</h2>
            <p>Find a tutor who understands your goals and helps you achieve them.</p>
          </div>
        </section>
        <BecomeTutorSection />
        <FAQSection />
      </main>
      <HomeFooter />
    </div>
  )
}
