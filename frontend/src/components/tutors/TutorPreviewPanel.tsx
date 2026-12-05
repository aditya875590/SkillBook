import { Link } from 'react-router-dom'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { TutorVideo } from './TutorVideo'
import { tutorProfileUrl } from '../../services/discovery'
import type { TutorProfile, TutorSummary } from '../../types'
import type { DemoTutor } from '../../services/demoTutors'

export function TutorPreviewPanel({ tutor, profile, loading, error, from, onSchedule, onRetry, demoTutor }: {
  tutor: TutorSummary; profile?: TutorProfile; loading: boolean; error: boolean; from: string; onSchedule: () => void; onRetry: () => void; demoTutor?: DemoTutor
}) {
  return <div className="tutor-preview-content">
    <TutorVideo key={tutor.userId} id={tutor.userId} name={tutor.name} url={demoTutor?.introVideo ?? profile?.introVideo} resolved={!loading && !error} inline={!!demoTutor} sample={!!demoTutor} />
    <div className="tutor-preview-details">
      <p className="eyebrow">{demoTutor ? 'Demo lesson preview' : 'A little introduction'}</p>
      <h2>Meet {tutor.name.split(' ')[0]}.</h2>
      <p>{tutor.skills.map(skill => skill.name).join(' · ')}</p>
      {loading && <p className="preview-status" role="status">Loading introduction…</p>}
      {error && <p className="preview-status" role="alert">Couldn’t load the introduction. <button className="underline" onClick={onRetry}>Retry</button></p>}
      {demoTutor ? <p className="demo-video-credit">{demoTutor.videoTitle}<br />Illustrative lesson from <a href={demoTutor.videoSource} target="_blank" rel="noreferrer">MIT OpenCourseWare</a>, not a recording of this fictional teacher.</p>
        : <Button variant="secondary" onClick={onSchedule}><Icon name="calendar" />View full schedule</Button>}
      <Link className="sb-link-button" to={tutorProfileUrl(tutor.userId, from)}>View tutor profile <Icon name="arrow" /></Link>
      <span className="preview-footnote">The right connection makes a difference.</span>
    </div>
  </div>
}
