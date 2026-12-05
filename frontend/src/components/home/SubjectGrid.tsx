import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSkills } from '../../services/tutors'
import { HomeIcon, type IconName } from './HomeIcon'

const suggestedSubjects = [
  'Mathematics', 'English', 'Computer Science', 'Java Programming', 'Python Programming',
  'Web Development', 'Physics', 'Chemistry', 'Data Science', 'Data Structures and Algorithms',
  'Communication Skills', 'Artificial Intelligence',
]

function subjectIcon(name: string): IconName {
  const subject = name.toLowerCase()
  if (/math|calculus|algebra/.test(subject)) return 'math'
  if (/english|language|literature/.test(subject)) return 'book'
  if (/java/.test(subject)) return 'coffee'
  if (/python|programming|code/.test(subject)) return 'code'
  if (/web|computer/.test(subject)) return 'monitor'
  if (/physics/.test(subject)) return 'atom'
  if (/chemistry|biology/.test(subject)) return 'flask'
  if (/data science/.test(subject)) return 'data'
  if (/algorithm|structure/.test(subject)) return 'network'
  if (/communication/.test(subject)) return 'chat'
  if (/intelligence/.test(subject)) return 'spark'
  return 'book'
}

export function PlatformFeatures() {
  return <section className="home-container home-features" aria-label="Learning with SkillBook">
    {[
      ['1-to-1', 'Lessons built around you'],
      ['Your time', 'Flexible lesson scheduling'],
      ['Your choice', 'Academic & technical skills'],
      ['Face-to-face', 'Online audio & video sessions'],
      ['One place', 'Bookings, lessons & messages'],
    ].map(([title, description]) => <div key={title}><strong>{title}</strong><span>{description}</span></div>)}
  </section>
}

export function SubjectGrid() {
  const [subjects, setSubjects] = useState(suggestedSubjects)
  const [expanded, setExpanded] = useState(false)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'fallback'>('loading')
  const extraSubject = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    let active = true
    fetchSkills().then(skills => {
      if (!active) return
      if (skills.length) {
        const names = [...new Set(skills.map(skill => skill.name))]
        // Prefer familiar categories, retaining the API's exact filter values.
        names.sort((a, b) => {
          const rank = (name: string) => {
            const index = suggestedSubjects.findIndex(subject => subject.toLowerCase() === name.toLowerCase())
            return index < 0 ? suggestedSubjects.length : index
          }
          return rank(a) - rank(b) || a.localeCompare(b)
        })
        setSubjects(names)
        setLoadState('ready')
      } else setLoadState('fallback')
    }).catch(() => { if (active) setLoadState('fallback') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (expanded) extraSubject.current?.focus({ preventScroll: true })
  }, [expanded])

  return <section className="home-container home-subjects home-section" id="subjects" aria-labelledby="subjects-heading">
    <div className="home-section-heading">
      <div><p className="home-kicker">A new skill starts here</p><h2 id="subjects-heading">What will you learn next?</h2></div>
      <Link className="home-text-link" to="/discover">Explore all tutors <HomeIcon name="arrow" /></Link>
    </div>
    <div className="home-subject-grid" id="subject-list">
      {(expanded ? subjects : subjects.slice(0, 9)).map((subject, index) => <Link
        className="home-subject-card" key={subject} to={`/discover?${new URLSearchParams({ skill: subject })}`}
        ref={index === 9 ? extraSubject : undefined}
      >
        <HomeIcon className="home-subject-icon" name={subjectIcon(subject)} />
        <span><h3>{subject}</h3><span>Explore tutors</span></span>
        <HomeIcon className="home-subject-chevron" name="chevron" />
      </Link>)}
    </div>
    <div className="home-subject-bottom">
      {subjects.length > 9 && <button type="button" className="home-show-more" aria-expanded={expanded} aria-controls="subject-list" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show fewer subjects' : 'Show more subjects'} <HomeIcon name={expanded ? 'up' : 'down'} />
      </button>}
      {loadState === 'fallback' && <p className="home-subject-note">Explore these subject ideas. Tutor availability appears in search.</p>}
    </div>
  </section>
}
