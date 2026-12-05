import { Link } from 'react-router-dom'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { formatINR, tutorProfileUrl } from '../../services/discovery'
import type { TutorSummary } from '../../types'

interface Props {
  tutor: TutorSummary
  active: boolean
  from: string
  saved: boolean
  saving: boolean
  canRequest: boolean
  approved: boolean
  onSave: () => void
  onSelect: () => void
  onPreview: () => void
  onSchedule: (consultation: boolean) => void
  photoUrl?: string
  demo?: boolean
}

export function TutorCard({ tutor, active, from, saved, saving, canRequest, approved, onSave, onSelect, onPreview, onSchedule, photoUrl, demo = false }: Props) {
  const profileUrl = tutorProfileUrl(tutor.userId, from)
  return <article className={`tutor-result-card ${active ? 'tutor-result-active' : ''}`} aria-label={`${tutor.name}, tutor`} onMouseEnter={onSelect} onFocusCapture={onSelect}>
    <Link className="tutor-photo-link" to={profileUrl} aria-label={`View ${tutor.name}'s profile`}>
      <Avatar name={tutor.name} userId={tutor.userId} src={photoUrl} className="tutor-result-photo" />
    </Link>
    <div className="tutor-result-info">
      <Link className="tutor-name-link" to={profileUrl}><h2>{tutor.name}</h2></Link>
      {demo && <span className="demo-profile-label">Demo teacher</span>}
      <p className="tutor-subject-line"><Icon name="book" />{tutor.skills.map(skill => skill.name).join(' · ') || 'Subjects on profile'}</p>
      <p className="tutor-experience"><Icon name="calendar" />{tutor.experienceYears} {tutor.experienceYears === 1 ? 'year' : 'years'} of teaching experience</p>
      <p className="tutor-description">{tutor.bio || 'Get to know this tutor, explore their subjects, and find a time that works for you.'}</p>
      <Link className="tutor-learn-more" to={profileUrl}>Learn more</Link>
      <button className="tutor-mobile-preview" type="button" onClick={onPreview}><Icon name="video" />Preview tutor</button>
    </div>
    <div className="tutor-result-actions">
      <div className="tutor-price-row">
        <div className="tutor-rating">{tutor.rating > 0 ? <><strong><Icon name="star" />{tutor.rating.toFixed(1)}</strong><span>Average rating</span></> : <><strong aria-hidden="true">—</strong><span>No rating yet</span></>}</div>
        <div className="tutor-price"><strong>{formatINR(tutor.hourlyRate)}</strong><span>per hour</span></div>
        {canRequest && <button className="sb-icon-button tutor-save" aria-label={`${saved ? 'Unsave' : 'Save'} ${tutor.name}`} aria-pressed={saved} disabled={saving} onClick={onSave}><Icon name="heart" fill={saved ? 'currentColor' : 'none'} /></button>}
      </div>
      <div className="tutor-card-buttons">
        {demo && <Button onClick={onPreview}><Icon name="play" />Watch demo video</Button>}
        {canRequest ? <>
          <Button onClick={() => onSchedule(false)}>Book a lesson</Button>
          {approved ? <Link className="sb-link-button sb-link-secondary" to={`/inbox?to=${tutor.userId}`}>Open conversation</Link> : <Button variant="secondary" onClick={() => onSchedule(true)}>Request consultation</Button>}
        </> : <Link className="sb-link-button sb-link-secondary" to={profileUrl}>View tutor profile</Link>}
      </div>
    </div>
  </article>
}
