import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal } from '../ui/Modal'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { AvailabilityCalendar, slotDuration } from './AvailabilityCalendar'
import { getStoredUser } from '../../services/auth'
import { authUrl } from '../../services/navigation'
import { formatINR, tutorProfileUrl } from '../../services/discovery'
import type { AvailabilitySlot, TutorSummary } from '../../types'

export function ScheduleModal({ tutor, consultation = false, from, subject, onClose }: { tutor: TutorSummary; consultation?: boolean; from: string; subject?: string; onClose: () => void }) {
  const [selected, setSelected] = useState<AvailabilitySlot>()
  const navigate = useNavigate()
  const user = getStoredUser()
  const canBook = !user || user.role === 'USER'
  return <Modal title={consultation ? 'Schedule a consultation' : 'Find a time to learn'} onClose={onClose}>
    <div className="schedule-tutor"><Avatar userId={tutor.userId} name={tutor.name} /><div><strong>{tutor.name}</strong><p>{subject || tutor.skills.map(skill => skill.name).join(', ')}</p></div><span>{formatINR(tutor.hourlyRate)}<small>per hour</small></span></div>
    <AvailabilityCalendar tutorId={tutor.userId} onSelect={setSelected} selectedId={selected?.id} />
    {selected && <div className="schedule-summary">
      <div><strong>{new Date(selected.startAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</strong><p>{slotDuration(selected)} minutes · {formatINR(tutor.hourlyRate * slotDuration(selected) / 60)} at the listed rate</p></div>
      {canBook && <Button onClick={() => {
        const destination = `${tutorProfileUrl(tutor.userId, from, { slot: selected.id, ...(consultation ? { action: 'consultation' } : {}), ...(subject ? { subject } : {}) })}#availability`
        navigate(user ? destination : authUrl(destination))
      }}>{user ? 'Review request' : 'Sign in to continue'}</Button>}
    </div>}
    {!canBook && <p className="calendar-note">You can view this schedule. A user account is required to request a lesson.</p>}
  </Modal>
}
