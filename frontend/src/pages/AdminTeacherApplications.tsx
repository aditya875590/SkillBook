import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { apiErrorMessage, getStoredUser } from '../services/auth'
import { teacherApplications, reviewTeacherApplication, type TeacherApplication } from '../services/teacherApplications'
import type { PageData } from '../types'

export default function AdminTeacherApplications() {
  const user = getStoredUser()
  const [status, setStatus] = useState('PENDING')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<PageData<TeacherApplication> | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (user?.role !== 'ADMIN') return
    let active = true
    setLoading(true); setError('')
    teacherApplications(status, page).then(result => {
      if (!active) return
      if (page > 0 && !result.content.length) { setPage(p => p - 1); return }
      setData(result)
    }).catch(err => { if (active) setError(apiErrorMessage(err, 'Could not load applications.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user?.role, status, page, revision])
  if (user?.role !== 'ADMIN') return <AppShell><Alert type="error">Administrator access is required.</Alert></AppShell>
  async function review(application: TeacherApplication, approve: boolean) {
    setBusy(true); setError(''); setSuccess('')
    try {
      await reviewTeacherApplication(application.id, approve, notes[application.id] || '')
      setSuccess(`${application.name}’s application ${approve ? 'approved. Teacher access is now enabled.' : 'rejected.'}`)
      setRevision(r => r + 1)
    } catch (err) { setError(apiErrorMessage(err, 'Could not review application.')) }
    finally { setBusy(false) }
  }
  return <AppShell>
    <header className="workspace-head"><p className="eyebrow">Administration</p><h1>Teacher applications</h1><p>Review users’ teaching details and approve teacher access.</p><Link className="underline" to="/admin/accounts">Manage accounts</Link></header>
    <label>Status <select className="ml-3 rounded border p-2" disabled={busy} value={status} onChange={e => { setStatus(e.target.value); setPage(0) }}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select></label>
    {error && <Alert type="error">{error} <button className="underline" onClick={() => setRevision(r => r + 1)}>Retry</button></Alert>}
    {success && <Alert type="success">{success}</Alert>}
    {loading ? <p className="my-6" role="status">Loading applications…</p> : <div className="my-6 space-y-5">
      {data?.content.length === 0 && <p>No {status.toLowerCase()} applications.</p>}
      {data?.content.map(application => <article className="sb-panel" key={application.id}>
        <h2 className="text-xl font-bold">{application.name}</h2><p>{application.email}</p>
        <p className="my-3 font-semibold">{application.subjects} · {application.experienceYears} years · ₹{application.hourlyRate}/hour</p>
        <h3 className="font-semibold">About their teaching</h3><p className="mb-4 whitespace-pre-wrap">{application.bio}</p>
        <h3 className="font-semibold">Qualifications</h3><p className="mb-4 whitespace-pre-wrap">{application.qualifications}</p>
        {application.status === 'PENDING' ? <>
          <label className="block">Review note for {application.name}<textarea className="my-2 block w-full rounded border p-3" maxLength={1000} value={notes[application.id] || ''} onChange={e => setNotes({ ...notes, [application.id]: e.target.value })} /></label>
          <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => review(application, true)}>Approve teacher</Button><Button variant="secondary" disabled={busy} onClick={() => review(application, false)}>Reject application</Button></div>
        </> : <p>{application.status} {application.reviewNote && `· ${application.reviewNote}`}</p>}
      </article>)}
      {data && data.totalPages > 1 && <nav aria-label="Application pages" className="flex items-center gap-4"><Button disabled={busy || page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button><span>Page {page + 1} of {data.totalPages}</span><Button disabled={busy || page + 1 >= data.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button></nav>}
    </div>}
  </AppShell>
}
