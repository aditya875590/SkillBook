import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { Button } from '../components/ui/Button'
import { Alert } from '../components/ui/Alert'
import { Icon } from '../components/ui/Icon'
import { Modal } from '../components/ui/Modal'
import { TutorSearchFilters } from '../components/tutors/TutorSearchFilters'
import { TutorCard } from '../components/tutors/TutorCard'
import { TutorPreviewPanel } from '../components/tutors/TutorPreviewPanel'
import { ScheduleModal } from '../components/tutors/ScheduleModal'
import { getStoredUser, apiErrorMessage } from '../services/auth'
import { authUrl } from '../services/navigation'
import { searchTutorCatalog, fetchSkills, fetchTutorProfile } from '../services/tutors'
import { discoveryParams, readDiscoveryFilters, tutorProfileUrl, type DiscoveryFilters } from '../services/discovery'
import api from '../services/api'
import type { Skill, TutorProfile, TutorSummary } from '../types'
import '../styles/discovery.css'
import { demoSkills, findDemoTutor } from '../services/demoTutors'

export default function Discover() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => readDiscoveryFilters(params), [params])
  const normalized = discoveryParams(filters).toString()
  const location = useLocation()
  const navigate = useNavigate()
  const from = `/discover${normalized ? `?${normalized}` : ''}`
  const user = getStoredUser()
  const [skills, setSkills] = useState<Skill[]>([])
  const [tutors, setTutors] = useState<TutorSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [selectedId, setSelectedId] = useState('')
  const [profile, setProfile] = useState<TutorProfile>()
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState(false)
  const [previewRevision, setPreviewRevision] = useState(0)
  const [mobilePreview, setMobilePreview] = useState(false)
  const [schedule, setSchedule] = useState<{ tutor: TutorSummary; consultation: boolean }>()
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [approved, setApproved] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState('')
  const [actionError, setActionError] = useState('')
  const cache = useRef(new Map<string, TutorProfile>())
  const filterBar = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (params.toString() !== normalized) setParams(normalized, { replace: true })
  }, [normalized, params, setParams])
  useEffect(() => {
    let active = true
    setSkills(demoSkills)
    fetchSkills().then(data => {
      if (active) setSkills([...new Map([...data, ...demoSkills].map(skill => [skill.name, skill])).values()].sort((a, b) => a.name.localeCompare(b.name)))
    }).catch(() => {})
    return () => { active = false }
  }, [])
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setLoading(true); setError(''); setMobilePreview(false); setSchedule(undefined)
    searchTutorCatalog(readDiscoveryFilters(new URLSearchParams(normalized)), controller.signal)
      .then(data => {
        if (!active) return
        setTutors(data.tutors)
        if (data.liveUnavailable) setError('Some live tutors could not be loaded. Demo teachers are still available below.')
        setSelectedId(previous => data.tutors.some(tutor => tutor.userId === previous) ? previous : data.tutors[0]?.userId ?? '')
      })
      .catch(err => { if (active && !controller.signal.aborted) setError(apiErrorMessage(err, 'Could not load tutors. Please try again.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false; controller.abort() }
  }, [normalized, revision])
  useEffect(() => {
    if (user?.role !== 'USER') return
    let active = true
    api.get('/favourites').then(({ data }) => { if (active) setSaved(new Set(data.data.map((item: { tutorId: string }) => item.tutorId))) }).catch(() => {})
    api.get('/inbox').then(({ data }) => { if (active) setApproved(new Set(data.data.map((item: { id: string }) => item.id))) }).catch(() => {})
    return () => { active = false }
  }, [user?.id, user?.role])
  useEffect(() => {
    if (findDemoTutor(selectedId)) { setProfile(undefined); setPreviewLoading(false); setPreviewError(false); return }
    if (!selectedId) { setProfile(undefined); return }
    let active = true
    setPreviewError(false)
    const cached = cache.current.get(selectedId)
    setProfile(cached)
    setPreviewLoading(!cached)
    if (cached) return
    const timer = window.setTimeout(() => {
      fetchTutorProfile(selectedId).then(data => {
        cache.current.set(selectedId, data)
        if (active) setProfile(data)
      }).catch(() => { if (active) setPreviewError(true) })
        .finally(() => { if (active) setPreviewLoading(false) })
    }, 120)
    return () => { active = false; clearTimeout(timer) }
  }, [selectedId, previewRevision])
  useEffect(() => {
    if (!filterBar.current) return
    const observer = new ResizeObserver(entries => root.current?.style.setProperty('--filter-height', `${entries[0].contentRect.height}px`))
    observer.observe(filterBar.current)
    return () => observer.disconnect()
  }, [])

  const change = (next: DiscoveryFilters) => setParams(discoveryParams({ ...next, page: 0 }))
  const reset = () => setParams({})
  const selected = tutors.find(tutor => tutor.userId === selectedId)
  const saveTutor = async (tutor: TutorSummary) => {
    if (!user) { navigate(authUrl(tutorProfileUrl(tutor.userId, from, { action: 'favourite' }))); return }
    setSaving(tutor.userId); setActionError('')
    try {
      if (saved.has(tutor.userId)) await api.delete(`/favourites/${tutor.userId}`)
      else await api.put(`/favourites/${tutor.userId}`)
      setSaved(previous => { const next = new Set(previous); if (next.has(tutor.userId)) next.delete(tutor.userId); else next.add(tutor.userId); return next })
    } catch (err) { setActionError(apiErrorMessage(err, 'Could not update your saved tutors.')) }
    finally { setSaving('') }
  }
  const preview = selected && <TutorPreviewPanel tutor={selected} demoTutor={findDemoTutor(selectedId)} profile={profile?.userId === selectedId ? profile : undefined} loading={previewLoading} error={previewError} from={from}
    onSchedule={() => { setMobilePreview(false); setSchedule({ tutor: selected, consultation: false }) }}
    onRetry={() => setPreviewRevision(value => value + 1)} />

  return <AppShell wide>
    <div className="discovery-page" ref={root}>
      <header className="discovery-heading">
        <div><p className="eyebrow">Your goals. Your pace. Your tutor.</p><h1>{filters.skill ? `Explore ${filters.skill} tutors.` : 'Find your perfect tutor.'}</h1><p>Someone who gets your goals. A lesson that makes things click.</p></div>
        <div className="discovery-heading-art" aria-hidden="true"><Icon name="book" /><span>Great things<br />start with a lesson.</span></div>
      </header>
      <div ref={filterBar} className="discovery-sticky-filters"><TutorSearchFilters filters={filters} skills={skills} onChange={change} onReset={reset} /></div>
      <div className="discovery-results-heading">
        <p aria-live="polite">{loading ? 'Finding your learning partner…' : <><strong>{tutors.length}</strong> {filters.skill ? `${filters.skill} ` : ''}{tutors.length === 1 ? 'tutor' : 'tutors'} to explore{tutors.some(tutor => findDemoTutor(tutor.userId)) && <span className="sb-muted"> · includes {tutors.filter(tutor => findDemoTutor(tutor.userId)).length} demo teachers</span>}</>}</p>
        <span><Icon name="video" />One-to-one online lessons</span>
      </div>
      {actionError && <Alert type="error" onDismiss={() => setActionError('')}>{actionError}</Alert>}
      {error && <Alert type="info"><span>{error} </span><button className="underline" onClick={() => setRevision(value => value + 1)}>Try again</button></Alert>}
        <div className="discovery-results-layout" aria-busy={loading}>
          <div className="discovery-results">
            {loading ? Array.from({ length: 3 }, (_, index) => <div className="sb-skeleton-card" key={index} role="status" aria-label="Loading tutors"><div className="sb-skeleton" /><div><div className="sb-skeleton" /><div className="sb-skeleton" /><div className="sb-skeleton" /></div></div>) :
              !tutors.length ? <div className="sb-empty"><Icon name="search" /><h2>A different search could be the start.</h2><p>No tutors match these filters. Try another subject or a wider price range.</p><Button variant="secondary" onClick={reset}>Clear filters</Button></div> :
                tutors.map(tutor => <TutorCard key={tutor.userId} tutor={tutor} active={selectedId === tutor.userId} from={from}
                  demo={!!findDemoTutor(tutor.userId)} photoUrl={findDemoTutor(tutor.userId)?.photoUrl}
                  saved={saved.has(tutor.userId)} saving={saving === tutor.userId} canRequest={!findDemoTutor(tutor.userId) && (!user || user.role === 'USER')} approved={approved.has(tutor.userId)}
                  onSave={() => void saveTutor(tutor)} onSelect={() => setSelectedId(tutor.userId)}
                  onPreview={() => {
                    setSelectedId(tutor.userId)
                    if (findDemoTutor(tutor.userId) && window.matchMedia('(min-width: 901px)').matches) {
                      document.getElementById('tutor-preview')?.scrollIntoView({ block: 'nearest' })
                      document.getElementById('tutor-preview')?.focus({ preventScroll: true })
                    } else setMobilePreview(true)
                  }}
                  onSchedule={consultation => setSchedule({ tutor, consultation })} />)}
          </div>
          {!loading && selected && <aside id="tutor-preview" tabIndex={-1} className="discovery-preview" aria-label={`Preview of ${selected.name}`}>{preview}</aside>}
        </div>
      {mobilePreview && selected && <Modal title={`Preview ${selected.name}`} onClose={() => setMobilePreview(false)}>{preview}</Modal>}
      {schedule && <ScheduleModal key={`${schedule.tutor.userId}-${schedule.consultation}`} tutor={schedule.tutor} consultation={schedule.consultation} from={location.pathname + location.search} subject={filters.skill} onClose={() => setSchedule(undefined)} />}
    </div>
  </AppShell>
}
