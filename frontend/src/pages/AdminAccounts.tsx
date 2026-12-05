import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { getStoredUser, apiErrorMessage } from '../services/auth'
import api from '../services/api'
import type { PageData, User } from '../types'

type Account = User & { active: boolean }

export default function AdminAccounts() {
  const user = getStoredUser()
  const [page,setPage] = useState(0)
  const [data,setData] = useState<PageData<Account> | null>(null)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [success,setSuccess] = useState('')
  const [selected,setSelected] = useState<string | null>(null)
  const [busy,setBusy] = useState(false)
  const [revision,setRevision] = useState(0)
  useEffect(() => {
    if (user?.role !== 'ADMIN') return
    let active = true
    setLoading(true);setError('')
    api.get('/admin/accounts',{params:{page}})
      .then(({data})=>{if(active)setData(data.data)})
      .catch(err=>{if(active)setError(apiErrorMessage(err,'Could not load accounts.'))})
      .finally(()=>{if(active)setLoading(false)})
    return ()=>{active=false}
  },[page,revision,user?.role])
  if (!user) return <Navigate to="/login" replace/>
  if (user.role !== 'ADMIN') return <AppShell><Alert type="error">Administrator access is required.</Alert></AppShell>
  return <AppShell>
    <header className="workspace-head"><p className="eyebrow">Administration</p><h1>Manage accounts</h1><p>Deactivate user or teacher access while preserving lesson and conversation history.</p><Link className="sb-link-button" to="/admin/teacher-applications">Review teacher applications</Link></header>
    {error && <Alert type="error">{error}</Alert>}
    {success && <Alert type="success">{success}</Alert>}
    {loading ? <p role="status" className="py-6">Loading accounts…</p> : <>
      {!data && <Button className="mt-4" onClick={()=>setRevision(r=>r+1)}>Retry</Button>}
      {data?.content.length === 0 && <p className="py-6">No user or teacher accounts yet.</p>}
      <ul className="my-6 space-y-4">{data?.content.map(account=><li key={account.id} className="rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><h2 className="font-semibold">{account.name}</h2><p className="text-sm text-text-secondary">{account.email}</p><p className="text-sm">{account.role === 'TUTOR' ? 'Teacher' : 'User'} · {account.active ? 'Active' : 'Deactivated'}</p></div>
          {account.active && <Button variant="secondary" disabled={busy} aria-expanded={selected===account.id} onClick={()=>{setSelected(account.id);setError('');setSuccess('')}}>Deactivate account</Button>}
        </div>
        {selected === account.id && <section aria-label={`Confirm deactivation of ${account.name}`} className="mt-4 rounded-lg border border-border p-4">
          <p>Deactivate {account.name}? They will lose access immediately. Confirmed bookings without payment records will be cancelled and participants notified. Booking and message history is retained. Accounts with unsettled booking/payment work must be resolved first.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="danger" loading={busy} onClick={async()=>{
              setBusy(true);setError('')
              try {
                await api.post(`/admin/accounts/${account.id}/deactivate`,{confirmed:true})
                setSelected(null);setSuccess(`${account.name} has been deactivated.`);setRevision(r=>r+1)
              } catch(err){setError(apiErrorMessage(err,'Could not deactivate account.'))}
              finally {setBusy(false)}
            }}>Confirm deactivation</Button>
            <Button variant="secondary" disabled={busy} onClick={()=>setSelected(null)}>Keep account</Button>
          </div>
        </section>}
      </li>)}</ul>
      {data && data.totalPages>1 && <nav aria-label="Account pages" className="flex items-center justify-between gap-3">
        <Button variant="secondary" disabled={page===0||busy} onClick={()=>{setSelected(null);setPage(p=>p-1)}}>Previous</Button>
        <span>Page {page+1} of {data.totalPages}</span>
        <Button variant="secondary" disabled={page+1>=data.totalPages||busy} onClick={()=>{setSelected(null);setPage(p=>p+1)}}>Next</Button>
      </nav>}
    </>}
  </AppShell>
}
