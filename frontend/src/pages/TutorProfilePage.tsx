import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { Alert } from '../components/ui/Alert'
import { Spinner } from '../components/ui/Spinner'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { TutorExtras } from '../components/TutorExtras'
import { fetchTutorProfile } from '../services/tutors'
import { fetchAvailability } from '../services/availability'
import { getStoredUser } from '../services/auth'
import type { AvailabilitySlot, TutorProfile } from '../types'
import api from '../services/api'
import { authUrl } from '../services/navigation'
import { RequestModal } from '../components/RequestModal'
import { listRequests } from '../services/requests'
import { AvailabilityCalendar } from '../components/tutors/AvailabilityCalendar'
import { TutorVideo } from '../components/tutors/TutorVideo'
import { discoveryReturn, formatINR } from '../services/discovery'
import '../styles/discovery.css'
import '../styles/profile.css'

function TutorProfilePage() {
  const params = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const user = getStoredUser()
  const userId = params.userId
  const [query,setQuery] = useSearchParams()
  const [saved,setSaved] = useState(false)
  const [profile, setProfile] = useState<TutorProfile | null>(null)
  const [slots, setSlots] = useState<AvailabilitySlot[]>([])
  const [loading, setLoading] = useState(true)
  const [slotsError, setSlotsError] = useState(false)
  const [bookingSlotId, setBookingSlotId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [success, setSuccess] = useState('')
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null)
  const [message, setMessage] = useState('')
  const [paymentsEnabled, setPaymentsEnabled] = useState<boolean | null>(null)
  const [sandbox,setSandbox] = useState(false)
  const [requestOpen,setRequestOpen]=useState(query.get('action')==='request')
  const [consultation,setConsultation]=useState(query.get('action')==='consultation')
  const [subject,setSubject]=useState(query.get('subject') || ''),[video,setVideo]=useState(true)
  const [communication,setCommunication]=useState<'none'|'pending'|'approved'>('none')
  useEffect(() => {
    if (user?.role === 'USER') api.get('/bookings/settings')
      .then(({data}) => {setPaymentsEnabled(data.data.paymentsEnabled);setSandbox(data.data.sandbox)})
      .catch(() => setPaymentsEnabled(null))
  }, [user?.role])

  useEffect(() => {
    if (!userId) {
      setError('Missing tutor identifier')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    setSelectedSlot(null)
    setCommunication('none')
    setSaved(false)
    setBookingError('')
    let active = true
    fetchTutorProfile(userId)
      .then(data => { if (active) setProfile(data) })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load tutor profile')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [userId])

  const isStudentViewer = user?.role === 'USER'
  useEffect(()=>{
    if(!isStudentViewer||!userId)return
    let active=true
    void Promise.all([api.get('/inbox'),listRequests()]).then(([contacts,requests])=>{
      if(active)setCommunication(contacts.data.data.some((c:{id:string})=>c.id===userId)?'approved':requests.some(r=>r.request.tutorId===userId&&r.request.state==='PENDING')?'pending':'none')
    }).catch(()=>{})
    return()=>{active=false}
  },[isStudentViewer,userId])
  useEffect(()=>{
    if(!isStudentViewer || !userId)return
    if(query.get('action')==='favourite') {
      api.put(`/favourites/${userId}`).then(()=>{setSaved(true);const next=new URLSearchParams(query);next.delete('action');setQuery(next,{replace:true})})
        .catch(()=>setError('Could not save this tutor. Please try again.'))
    } else api.get('/favourites').then(({data})=>setSaved(data.data.some((f:{tutorId:string})=>f.tutorId===userId))).catch(()=>{})
  },[isStudentViewer,userId,query,setQuery])
  useEffect(() => {
    const id = query.get('slot')
    if (isStudentViewer && id) setSelectedSlot(slots.find(s => s.id === id && s.status === 'AVAILABLE' && Date.parse(s.startAt) > Date.now()) ?? null)
  }, [query, slots, isStudentViewer])

  useEffect(() => {
    if (!userId || !query.get('slot')) return
    let active = true
    setSlotsError(false)
    const from = new Date().toISOString()
    const to = new Date(Date.now() + 99 * 24 * 60 * 60 * 1000).toISOString()
    fetchAvailability(userId, from, to)
      .then(data => {
        if (!active) return
        setSlots(data)
        if (!data.some(slot => slot.id === query.get('slot') && slot.status === 'AVAILABLE' && Date.parse(slot.startAt) > Date.now())) {
          setSlotsError(true)
        }
      })
      .catch(() => { if (active) { setSlots([]); setSlotsError(true) } })
    return () => { active = false }
  }, [userId, isStudentViewer, query])

  const handleBook = async (slot: AvailabilitySlot) => {
    setBookingSlotId(slot.id)
    setBookingError('')
    setSuccess('')
    try {
      const booking = (await api.post('/bookings',{slotId:slot.id,message:message.trim()||undefined,subject,purpose:message,consultation,video})).data.data
      navigate(`/bookings?booked=${booking.id}`)
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Booking failed. Please try again.')
    } finally {
      setBookingSlotId(null)
    }
  }

  return (
    <AppShell>
      <Link
        to={discoveryReturn(query.get('from'))}
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-2 hover:underline"
      >
        ← Back to all tutors
      </Link>

      {loading ? (
        <div className="flex justify-center py-20 text-text-secondary">
          <Spinner size="lg" />
        </div>
      ) : error ? (
        <Alert type="error" onDismiss={() => setError('')}>{error}</Alert>
      ) : profile ? (
        <div className="tutor-profile-layout">
          <aside className="tutor-profile-booking">
            <div className="profile-panel">
              <TutorVideo id={profile.userId} name={profile.name} url={profile.introVideo} />
              <div className="profile-booking-copy">
                <p className="eyebrow">Your next step starts here</p>
                <h2>Learn with {profile.name.split(' ')[0]}.</h2>
                <div className="profile-booking-rate"><strong>{profile.hourlyRate == null ? 'Rate not set' : formatINR(profile.hourlyRate)}</strong><span>per hour</span><span>{profile.rating > 0 ? `★ ${profile.rating.toFixed(1)}` : 'No rating yet'}</span></div>
                {(!user||isStudentViewer)&&<div className="profile-actions">
                  <Button onClick={()=>{setConsultation(false);document.getElementById('availability')?.scrollIntoView()}}>Book a Lesson</Button>
                  <Button variant="secondary" onClick={()=>{setConsultation(true);document.getElementById('availability')?.scrollIntoView()}}>Schedule a Consultation</Button>
                  <button className="text-sm font-semibold text-primary" onClick={()=>communication==='none'?setRequestOpen(true):navigate(`/inbox?to=${userId}${communication==='pending'?'&tab=requests':''}`)}>{communication==='approved'?'Open conversation':communication==='pending'?'View pending request':'Request a Conversation'}</button>
                </div>}
                {(!user || isStudentViewer) && <button className="mt-3 text-sm underline" onClick={async()=>{
                  if(!user){const next = new URLSearchParams(query); next.set('action', 'favourite'); navigate(authUrl(`/tutors/${userId}?${next}`));return}
                  try{if(saved)await api.delete(`/favourites/${userId}`);else await api.put(`/favourites/${userId}`);setSaved(!saved)}
                  catch{setBookingError('Could not update favourites.')}
                }}>{saved?'Remove from favourites':'Save to favourites'}</button>}
              </div>
            </div>
          </aside>

          <div className="tutor-profile-main">
            <section className="sb-panel profile-introduction">
              <Avatar name={profile.name} userId={userId} className="profile-portrait" />
              <div><p className="eyebrow">Your learning partner</p><h1>{profile.name}</h1><p>{profile.skills?.map(skill => skill.name).join(' · ') || 'One-to-one tutoring'}</p><span>{profile.experienceYears ?? 0} years of teaching experience · {profile.rating > 0 ? `${profile.rating.toFixed(1)} average rating` : 'No rating yet'}</span></div>
            </section>
            <div className="sb-panel profile-about">
              <h2 className="m-0 text-xl font-bold text-text">About me</h2>
              {profile.bio ? (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{profile.bio}</p>
              ) : (
                <p className="mt-3 text-sm text-text-secondary/70">This tutor hasn't added a bio yet.</p>
              )}

              <h2 className="mt-8 text-lg font-semibold text-text">Subjects</h2>
              {profile.skills && profile.skills.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {profile.skills.map((skill) => (
                    <li key={skill.id} className="rounded-full border border-border-input bg-surface-input px-3 py-1 text-sm font-medium text-text-secondary">
                      {skill.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-text-secondary/70">No subjects listed yet.</p>
              )}

            </div>
            <section className="sb-panel profile-availability" id="availability">
                  <p className="eyebrow">Make time for your goals</p>
                  <h2 className="mt-2 text-2xl font-bold text-text">{consultation?'Schedule an introductory consultation':'Book a lesson'}</h2>
                  <p className="mt-3 text-sm text-text-secondary">Choose an available time. Your teacher approves before checkout. {paymentsEnabled === false && 'No payment is required during development.'}</p>
                  {(!user || isStudentViewer) && <div className="profile-session-types" role="group" aria-label="Session type"><button aria-pressed={!consultation} onClick={() => setConsultation(false)}>Lesson</button><button aria-pressed={consultation} onClick={() => setConsultation(true)}>Consultation</button></div>}
                  <ol className="booking-steps" aria-label="Booking steps"><li aria-current={!selectedSlot ? 'step' : undefined}>1. Choose a time</li><li aria-current={selectedSlot ? 'step' : undefined}>2. Review request</li><li>3. Tutor approval</li><li>4. Payment, if required</li></ol>
                  {success && <Alert type="success">{success}</Alert>}
                  {bookingError && <Alert type="error">{bookingError}</Alert>}
                  {slotsError && <p role="alert">We couldn’t restore your selected time. Please choose a time below.</p>}
                  <AvailabilityCalendar tutorId={profile.userId} onSelect={slot => { if (!user || isStudentViewer) setSelectedSlot(slot) }} selectedId={selectedSlot?.id} />
                  {selectedSlot && !user && <div className="schedule-summary"><p>{new Date(selectedSlot.startAt).toLocaleString()}</p><Button onClick={() => {
                    const next = new URLSearchParams(query); next.set('slot', selectedSlot.id)
                    if (consultation) next.set('action', 'consultation'); else next.delete('action')
                    navigate(authUrl(`/tutors/${userId}?${next}#availability`))
                  }}>Sign in to book</Button></div>}
                  {selectedSlot && isStudentViewer && <section className="mt-5 rounded-xl border border-border bg-surface-secondary p-5" aria-label="Review booking">
                    {sandbox && paymentsEnabled && <p className="mb-3 text-sm font-semibold">Sandbox Mode — No Real Money Will Be Charged</p>}
                    <p className="eyebrow">{consultation?'Your introduction':'Your next lesson'}</p>
                    <h3 className="mt-2 font-semibold">Request a session with {profile.name}</h3>
                    <p className="mt-2 text-sm">{new Date(selectedSlot.startAt).toLocaleString()} · {Math.round((Date.parse(selectedSlot.endAt) - Date.parse(selectedSlot.startAt)) / 60000)} minutes</p>
                    <p className="mt-3 text-xl font-bold">{paymentsEnabled === false ? 'No payment required' : profile.hourlyRate == null ? 'Rate not set' : `₹${(profile.hourlyRate * (Date.parse(selectedSlot.endAt) - Date.parse(selectedSlot.startAt)) / 3600000).toFixed(2)}`}</p>
                    <label className="mt-4 block text-sm font-medium">Subject<input className="mt-2 block w-full rounded-lg border border-border bg-surface p-3" list="lesson-subjects" maxLength={120} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
                    <datalist id="lesson-subjects">{profile.skills?.map(s=><option key={s.id} value={s.name}/>)}</datalist>
                    {consultation&&<label className="mt-4 block text-sm">Consultation preference <select value={video?'video':'audio'} onChange={e=>setVideo(e.target.value==='video')}><option value="video">Video</option><option value="audio">Audio</option></select></label>}
                    <label className="mt-4 block text-sm font-medium">{consultation?'Consultation purpose':'What would you like to learn?'}
                      <textarea className="mt-2 block w-full rounded-lg border border-border bg-surface p-3" value={message} onChange={e => setMessage(e.target.value)} maxLength={500} rows={3} placeholder="Share a goal or topic for your lesson…" />
                    </label>
                    <p className="my-3 text-xs text-text-secondary">Your teacher has up to 24 hours (or the session start) to accept. After approval, paid sessions have a 30-minute checkout window. You can cancel a pending request from Messages → Requests.</p>
                    <div className="flex gap-2">
                      <Button disabled={profile.hourlyRate == null||!subject.trim()||(consultation&&!message.trim())} loading={bookingSlotId !== null} onClick={() => handleBook(selectedSlot)}>Send booking request</Button>
                      <Button variant="secondary" disabled={bookingSlotId !== null} onClick={() => setSelectedSlot(null)}>Back</Button>
                    </div>
                  </section>}
            </section>
            {userId && <TutorExtras id={userId} />}
          </div>
        </div>
      ) : null}
      {requestOpen&&profile&&userId&&<RequestModal tutorId={userId} name={profile.name} subjects={profile.skills?.map(s=>s.name)||[]} onClose={()=>setRequestOpen(false)}/>}
    </AppShell>
  )
}

export default TutorProfilePage
