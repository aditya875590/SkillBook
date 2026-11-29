import { useEffect, useState } from 'react'
import api from '../services/api'
import { apiErrorMessage } from '../services/auth'
import { Button } from './ui/Button'
import { Input } from './ui/Input'

export function StudentDetails() {
  const [bio,setBio] = useState('')
  const [education,setEducation] = useState('')
  const [loading,setLoading] = useState(true)
  const [loaded,setLoaded] = useState(false)
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const [success,setSuccess] = useState('')
  const [revision,setRevision] = useState(0)
  useEffect(()=>{
    let active=true
    setLoading(true);setError('')
    api.get('/students/profile').then(({data})=>{
      if(active){setBio(data.data?.bio || '');setEducation(data.data?.educationLevel || '');setLoaded(true)}
    }).catch(err=>{if(active)setError(apiErrorMessage(err,'Could not load student profile.'))})
      .finally(()=>{if(active)setLoading(false)})
    return ()=>{active=false}
  },[revision])
  return <section aria-labelledby="student-details-heading">
    <h2 id="student-details-heading" className="mb-3 text-lg font-semibold">Student profile</h2>
    {loading ? <p role="status">Loading profile…</p> : loaded ? <form className="space-y-3" onSubmit={async e=>{
      e.preventDefault();setSaving(true);setError('');setSuccess('')
      try {await api.put('/students/profile',{bio:bio.trim(),educationLevel:education.trim()});setSuccess('Student profile saved.')}
      catch(err){setError(apiErrorMessage(err,'Could not save student profile.'))}
      finally{setSaving(false)}
    }}>
      <label className="block text-sm font-medium">About you
        <textarea value={bio} onChange={e=>setBio(e.target.value)} rows={4} maxLength={2000}
          className="mt-2 block w-full rounded-lg border border-border-input bg-surface-input p-3"/>
      </label>
      <Input label="Education level" value={education} onChange={e=>setEducation(e.target.value)} maxLength={50}/>
      <Button type="submit" loading={saving}>Save student profile</Button>
    </form> : <Button variant="secondary" onClick={()=>setRevision(r=>r+1)}>Retry loading profile</Button>}
    {error && <p role="alert" className="mt-3 text-error">{error}</p>}
    {success && <p role="status" className="mt-3">{success}</p>}
  </section>
}
