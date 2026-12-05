import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { Avatar } from '../components/ui/Avatar'
import { TutorVideo } from '../components/tutors/TutorVideo'
import { findDemoTutor } from '../services/demoTutors'
import { discoveryReturn, formatINR } from '../services/discovery'
import NotFound from './NotFound'
import '../styles/discovery.css'
import '../styles/profile.css'

export default function DemoTutorProfile() {
  const { userId } = useParams()
  const [params] = useSearchParams()
  const tutor = findDemoTutor(userId)
  if (!tutor) return <NotFound />
  return <AppShell>
    <Link className="inline-block mb-6 underline" to={discoveryReturn(params.get('from'))}>← Back to all tutors</Link>
    <div className="demo-catalog-banner"><div><strong>Demo teacher profile</strong><p>This fictional profile is for exploring SkillBook. Prices and ratings are examples; booking is unavailable.</p></div><Link to="/discover">Browse real tutors →</Link></div>
    <div className="tutor-profile-layout">
      <section className="tutor-profile-main">
        <div className="sb-panel profile-introduction"><Avatar name={tutor.name} src={tutor.photoUrl} className="profile-portrait" /><div><p className="eyebrow">Demo teacher</p><h1>{tutor.name}</h1><p>{tutor.skills.map(skill => skill.name).join(' · ')}</p><span>{tutor.experienceYears} years · ★ {tutor.rating.toFixed(1)} · Example profile details</span></div></div>
        <div className="sb-panel"><h2 className="text-2xl font-bold mb-4">About this demo teacher</h2><p>{tutor.bio}</p><p className="mt-6 font-bold">{formatINR(tutor.hourlyRate)} / hour · example rate</p></div>
      </section>
      <aside className="tutor-profile-booking sb-panel">
        <h2 className="text-2xl font-bold mb-4">Watch a demo lesson</h2>
        <TutorVideo key={tutor.userId} id={tutor.userId} name={tutor.name} url={tutor.introVideo} inline sample />
        <p className="demo-video-credit">{tutor.videoTitle}<br />Illustrative video from <a href={tutor.videoSource} target="_blank" rel="noreferrer">MIT OpenCourseWare</a>. The lecturer is not the fictional teacher shown here.</p>
      </aside>
    </div>
  </AppShell>
}
