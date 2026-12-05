import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { apiErrorMessage, fetchMe, getStoredUser } from '../services/auth'
import { myTeacherApplication, submitTeacherApplication, type TeacherApplication, type TeacherSubmission } from '../services/teacherApplications'

const empty: TeacherSubmission = { bio: '', subjects: '', experienceYears: 0, hourlyRate: 500, qualifications: '' }
export default function BecomeTeacher() {
  const [user, setUser] = useState(getStoredUser)
  const [application, setApplication] = useState<TeacherApplication | null>(null)
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    setLoading(true); setError(''); setLoadFailed(false)
    Promise.all([fetchMe(), myTeacherApplication()]).then(([me, data]) => {
      if (!active) return
      setUser(me); setApplication(data)
      if (data) setForm(data)
    }).catch(err => { if (active) { setLoadFailed(true); setError(apiErrorMessage(err, 'Could not load your application.')) } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])
  const approved = user?.role === 'TUTOR' || application?.status === 'APPROVED'
  return <AppShell>
    <header className="workspace-head"><p className="eyebrow">Share what you know</p><h1>Become a teacher</h1><p>Tell us about your teaching. An administrator will review your application.</p></header>
    {error && <Alert type="error">{error} <button className="underline" onClick={() => setRevision(r => r + 1)}>Retry</button></Alert>}
    {loading ? <p role="status">Loading your application…</p> : approved ?
      <section className="sb-panel"><h2 className="text-2xl font-bold">You’re approved to teach!</h2><p className="my-4">Your teacher profile is ready. Add your available lesson times to get started.</p><Link className="sb-link-button" to="/tutor/setup">Open teacher studio</Link><Link className="ml-4 underline" to="/tutor/availability">Set availability</Link></section>
      : application?.status === 'PENDING' ?
      <section className="sb-panel"><h2 className="text-2xl font-bold">Application pending review</h2><p className="my-4">Your request has been sent to the admin. You can continue using your account while you wait.</p><p><strong>Subjects:</strong> {application.subjects}</p><Button className="mt-5" variant="secondary" onClick={() => setRevision(r => r + 1)}>Check application status</Button></section>
      : !loadFailed && user?.role === 'USER' && <section className="sb-panel max-w-3xl">
        {application?.status === 'REJECTED' && <Alert type="info">Your application was not approved. {application.reviewNote || 'You can update your details and apply again.'}</Alert>}
        <form className="space-y-5" onSubmit={async event => {
          event.preventDefault(); setSaving(true); setError('')
          try { setApplication(await submitTeacherApplication({
            bio: form.bio.trim(), subjects: form.subjects.trim(), experienceYears: form.experienceYears,
            hourlyRate: form.hourlyRate, qualifications: form.qualifications.trim(),
          })) } catch (err) { setError(apiErrorMessage(err, 'Could not submit your application.')) }
          finally { setSaving(false) }
        }}>
          <p>Applying as <strong>{user.name}</strong> · {user.email}</p>
          <Input label="Subjects you teach" placeholder="Mathematics, Python" required maxLength={500} value={form.subjects} onChange={e => setForm({ ...form, subjects: e.target.value })} hint="Separate up to 10 subjects with commas." />
          <label className="block">About your teaching<textarea className="mt-2 block w-full rounded border p-3" required maxLength={2000} rows={5} value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} /></label>
          <Input label="Years of experience" type="number" required min={0} max={80} step={1} value={form.experienceYears} onChange={e => setForm({ ...form, experienceYears: Number(e.target.value) })} />
          <Input label="Hourly rate (INR)" type="number" required min={1} max={999999.99} step={0.01} value={form.hourlyRate} onChange={e => setForm({ ...form, hourlyRate: Number(e.target.value) })} />
          <label className="block">Qualifications and teaching background<textarea className="mt-2 block w-full rounded border p-3" required maxLength={2000} rows={4} value={form.qualifications} onChange={e => setForm({ ...form, qualifications: e.target.value })} /></label>
          <Button type="submit" loading={saving}>{application ? 'Resubmit application' : 'Submit application'}</Button>
        </form>
      </section>}
  </AppShell>
}
