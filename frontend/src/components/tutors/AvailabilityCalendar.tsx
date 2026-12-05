import { useEffect, useMemo, useState } from 'react'
import { fetchAvailability } from '../../services/availability'
import type { AvailabilitySlot } from '../../types'
import { Icon } from '../ui/Icon'
import { Button } from '../ui/Button'

export const localDateKey = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
export const slotDuration = (slot: AvailabilitySlot) => Math.round((Date.parse(slot.endAt) - Date.parse(slot.startAt)) / 60000)

export function AvailabilityCalendar({ tutorId, onSelect, selectedId }: { tutorId: string; onSelect: (slot: AvailabilitySlot) => void; selectedId?: string }) {
  const [week, setWeek] = useState(0)
  const [day, setDay] = useState('')
  const [slots, setSlots] = useState<AvailabilitySlot[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() + week * 7 + index)
    return date
  }), [week])

  useEffect(() => {
    let active = true
    const end = new Date(days[6]); end.setDate(end.getDate() + 1)
    setLoading(true); setError(''); setSlots([])
    fetchAvailability(tutorId, days[0].toISOString(), end.toISOString()).then(data => {
      if (!active) return
      const available = data.filter(slot => slot.status === 'AVAILABLE' && Date.parse(slot.startAt) > Date.now()
        && Date.parse(slot.startAt) >= days[0].getTime() && Date.parse(slot.startAt) < end.getTime()).sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
      setSlots(available)
      setDay(available[0] ? localDateKey(new Date(available[0].startAt)) : localDateKey(days[0]))
    }).catch(() => { if (active) setError('Availability could not be loaded. Please try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [tutorId, days, revision])

  const visible = slots.filter(slot => localDateKey(new Date(slot.startAt)) === day)
  return <div className="availability-calendar">
    <div className="calendar-week-nav">
      <button className="sb-icon-button" aria-label="Previous week" disabled={week === 0} onClick={() => setWeek(value => value - 1)}><Icon name="chevron" style={{ transform: 'rotate(180deg)' }} /></button>
      <strong aria-live="polite">{days[0].toLocaleDateString([], { month: 'short', day: 'numeric' })} – {days[6].toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</strong>
      <button className="sb-icon-button" aria-label="Next week" disabled={week >= 12} onClick={() => setWeek(value => value + 1)}><Icon name="chevron" /></button>
    </div>
    <p className="calendar-timezone"><Icon name="clock" /> Times shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
    <div className="calendar-days" role="group" aria-label="Choose a date">
      {days.map(date => {
        const key = localDateKey(date), count = slots.filter(slot => localDateKey(new Date(slot.startAt)) === key).length
        return <button type="button" key={key} aria-label={date.toLocaleDateString([], { dateStyle: 'full' })} aria-pressed={day === key} onClick={() => setDay(key)}>
          <span>{date.toLocaleDateString([], { weekday: 'short' })}</span><strong>{date.getDate()}</strong><span className={count ? 'calendar-day-available' : ''} aria-label={`${count} times available`} />
        </button>
      })}
    </div>
    {loading ? <p className="calendar-notice" role="status">Loading available times…</p> : error ? <div className="calendar-notice" role="alert">{error}<Button variant="secondary" onClick={() => setRevision(value => value + 1)}>Retry</Button></div> : visible.length ? <div className="calendar-slots" role="group" aria-label="Available times">
      {visible.map(slot => <button key={slot.id} type="button" aria-pressed={selectedId === slot.id} onClick={() => onSelect(slot)}>
        <strong>{new Date(slot.startAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</strong><span>{slotDuration(slot)} min</span>
      </button>)}
    </div> : <p className="calendar-notice">{slots.length ? 'No available times on this day. Try another date.' : 'No available times this week. Try the next week or request a conversation.'}</p>}
    <p className="calendar-note">Availability is confirmed when you submit your request. Your tutor approves before payment.</p>
  </div>
}
