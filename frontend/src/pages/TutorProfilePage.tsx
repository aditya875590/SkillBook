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
import { createBooking } from '../services/bookings'
import { getStoredUser } from '../services/auth'
import type { AvailabilitySlot, TutorProfile } from '../types'
import api from '../services/api'
import { authUrl } from '../services/navigation'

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
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [slotsError, setSlotsError] = useState(false)
  const [bookingSlotId, setBookingSlotId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [success, setSuccess] = useState('')
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null)
  const [message, setMessage] = useState('')
  const [paymentsEnabled, setPaymentsEnabled] = useState<boolean | null>(null)
  const [sandbox,setSandbox] = useState(false)
  useEffect(() => {
    if (user?.role === 'STUDENT') api.get('/bookings/settings')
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
    fetchTutorProfile(userId)
      .then(setProfile)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load tutor profile')
      })
      .finally(() => setLoading(false))
  }, [userId])

  const isStudentViewer = user?.role === 'STUDENT'
  useEffect(()=>{
    if(!isStudentViewer || !userId)return
    if(query.get('action')==='favourite') {
      api.put(`/favourites/${userId}`).then(()=>{setSaved(true);const next=new URLSearchParams(query);next.delete('action');setQuery(next,{replace:true})})
        .catch(()=>setError('Could not save this tutor. Please try again.'))
    } else api.get('/favourites').then(({data})=>setSaved(data.data.some((f:{tutorId:string})=>f.tutorId===userId))).catch(()=>{})
  },[isStudentViewer,userId,query,setQuery])
  useEffect(() => {
    const id = query.get('slot')
    if (isStudentViewer && id) setSelectedSlot(slots.find(s => s.id === id && s.status === 'AVAILABLE') ?? null)
  }, [query, slots, isStudentViewer])

  useEffect(() => {
    if (!userId) return
    setSlotsError(false)
    setLoadingSlots(true)
    const from = new Date().toISOString()
    const to = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    fetchAvailability(userId, from, to)
      .then(setSlots)
      .catch(() => { setSlots([]); setSlotsError(true) })
      .finally(() => setLoadingSlots(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isStudentViewer])

  const handleBook = async (slot: AvailabilitySlot) => {
    setBookingSlotId(slot.id)
    setBookingError('')
    setSuccess('')
    try {
      const booking = await createBooking({ slotId: slot.id, message: message.trim() || undefined })
      navigate(`/bookings?booked=${booking.id}`)
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Booking failed. Please try again.')
    } finally {
      setBookingSlotId(null)
    }
  }

  const messageUrl = `/inbox?${new URLSearchParams({to:userId ?? '', name:profile?.name ?? 'Tutor'})}`

  return (
    <AppShell>
      <Link
        to="/discover"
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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-1">
            <div className="profile-panel rounded-xl border border-border bg-surface p-6 shadow-sm">
              <p className="eyebrow mb-5 text-center">Tutor notebook</p>
              <div className="flex flex-col items-center text-center">
                <Avatar name={profile.name} userId={userId} size="lg" />
                <h1 className="mt-4 text-xl font-bold text-text">{profile.name}</h1>
                <p className="text-sm text-text-secondary">
                  {profile.experienceYears} yr{profile.experienceYears === 1 ? '' : 's'} experience
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="rounded-full bg-surface-input px-3 py-1 text-sm font-semibold text-text">
                    ★ {profile.rating.toFixed(1)}
                  </span>
                </div>
              <p className="mt-4 text-2xl font-bold text-primary">
                ₹{profile.hourlyRate}<span className="text-sm font-normal text-text-secondary"> /hr</span>
              </p>
                <Link className="action mt-5" to={messageUrl}>Message tutor ↗</Link>
                {(!user || isStudentViewer) && <button className="mt-3 text-sm underline" onClick={async()=>{
                  if(!user){navigate(authUrl(`/tutors/${userId}?action=favourite`));return}
                  try{if(saved)await api.delete(`/favourites/${userId}`);else await api.put(`/favourites/${userId}`);setSaved(!saved)}
                  catch{setBookingError('Could not update favourites.')}
                }}>{saved?'Remove from favourites':'Save to favourites'}</button>}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
              <h2 className="m-0 text-lg font-semibold text-text">About</h2>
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

              {(!user || isStudentViewer) && (
                <>
                  <h2 className="mt-8 text-lg font-semibold text-text">Available times</h2>
                  <p className="mt-1 text-sm text-text-secondary">Choose a time and confirm your lesson. {paymentsEnabled === false && 'No payment is required during development.'} Times shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>
                  {success && <Alert type="success">{success}</Alert>}
                  {bookingError && <Alert type="error">{bookingError}</Alert>}
                  {slotsError && <p>We couldn't load availability. You can still message this tutor.</p>}
                  {loadingSlots ? (
                    <div className="flex justify-center py-10 text-text-secondary"><Spinner /></div>
                  ) : slots.filter((s) => s.status === 'AVAILABLE').length === 0 ? (
                    <p className="mt-3 text-sm text-text-secondary/70">No upcoming availability right now.</p>
                  ) : (
                    <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {slots.filter((s) => s.status === 'AVAILABLE').map((slot) => (
                        <li key={slot.id} className="flex items-center justify-between gap-3 rounded-lg border border-border-input bg-surface-input px-4 py-3">
                          <div>
                            <p className="text-sm font-semibold text-text">
                              {new Date(slot.startAt).toLocaleDateString([], {weekday:'short',month:'short',day:'numeric'})}
                            </p>
                            <p className="text-sm text-text-secondary">
                              {new Date(slot.startAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}
                              {' – '}
                              {new Date(slot.endAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}
                            </p>
                          </div>
                          <Button disabled={bookingSlotId !== null} onClick={() => user ? setSelectedSlot(slot) : navigate(authUrl(`/tutors/${userId}?slot=${slot.id}`))}>{user ? 'Select time' : 'Sign in to book'}</Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {selectedSlot && <section className="mt-5 rounded-xl border border-primary bg-primary/5 p-5" aria-label="Review booking">
                    {sandbox && paymentsEnabled && <p className="mb-3 text-sm font-semibold">Sandbox Mode — No Real Money Will Be Charged</p>}
                    <p className="eyebrow">Your next lesson</p>
                    <h3 className="mt-2 font-semibold">Book a session with {profile.name}</h3>
                    <p className="mt-2 text-sm">{new Date(selectedSlot.startAt).toLocaleString()} · {Math.round((Date.parse(selectedSlot.endAt) - Date.parse(selectedSlot.startAt)) / 60000)} minutes</p>
                    <p className="mt-3 text-xl font-bold">{paymentsEnabled === false ? 'No payment required' : profile.hourlyRate == null ? 'Rate not set' : `₹${(profile.hourlyRate * (Date.parse(selectedSlot.endAt) - Date.parse(selectedSlot.startAt)) / 3600000).toFixed(2)}`}</p>
                    <label className="mt-4 block text-sm font-medium">What would you like to learn? (optional)
                      <textarea className="mt-2 block w-full rounded-lg border border-border bg-surface p-3" value={message} onChange={e => setMessage(e.target.value)} maxLength={500} rows={3} placeholder="Share a goal or topic for your lesson…" />
                    </label>
                    <p className="my-3 text-xs text-text-secondary">Your booking appears in My Bookings immediately and your teacher is notified. {paymentsEnabled === false ? 'No checkout or payment is required. You can cancel before the lesson starts without a fee.' : paymentsEnabled === true ? 'For paid lessons, cancel more than 24 hours ahead for a full refund; within 24 hours, a 50% fee applies.' : 'Payment requirements will be shown with your saved booking.'}</p>
                    <div className="flex gap-2">
                      <Button disabled={profile.hourlyRate == null} loading={bookingSlotId !== null} onClick={() => handleBook(selectedSlot)}>Confirm booking</Button>
                      <Button variant="secondary" disabled={bookingSlotId !== null} onClick={() => setSelectedSlot(null)}>Back</Button>
                    </div>
                  </section>}
                </>
              )}
            </div>
            {userId && <TutorExtras id={userId} video={profile.introVideo} />}
          </div>
        </div>
      ) : null}
    </AppShell>
  )
}

export default TutorProfilePage
