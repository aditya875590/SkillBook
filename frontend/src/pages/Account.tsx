import { useEffect,useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { GoogleButton } from '../components/GoogleButton'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { apiErrorMessage,getStoredUser } from '../services/auth'
import api from '../services/api'
import { fetchOwnProfile } from '../services/tutors'
import type { User } from '../types'
import { SkillMatches } from '../components/SkillMatches'
import { StudentDetails } from '../components/StudentDetails'

async function makePhoto(file:File) {
  if (!file.type.startsWith('image/') || file.size>12_000_000) throw new Error('Choose a photo smaller than 12 MB')
  const img=await createImageBitmap(file)
  try {
    const size=Math.min(img.width,img.height)
    const canvas=document.createElement('canvas');canvas.width=canvas.height=Math.min(size,600)
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,canvas.width,canvas.height)
    return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not read image')),'image/jpeg',0.85))
  } finally {img.close()}
}

export default function Account() {
  const user=getStoredUser(), role=user?.role
  const [version,update]=useState(0),[video,setVideo]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false)
  const [name,setName]=useState(user?.name || '')
  const [detailsError,setDetailsError]=useState('')
  const [detailsSuccess,setDetailsSuccess]=useState('')
  const [saving,setSaving]=useState(false)
  const [favourites,setFavourites]=useState<{tutorId:string;name:string}[]>([])
  useEffect(()=>{if(role==='USER')api.get('/favourites').then(({data})=>setFavourites(data.data)).catch(()=>setStatus('Could not load favourites.'))},[role])
  useEffect(()=>{if(role==='TUTOR') fetchOwnProfile().then(p=>setVideo(p?.introVideo??'')).catch(()=>setStatus('Could not load the tutor profile.'))},[role])
  if(!user)return <Navigate to="/login" replace/>
  return <AppShell photoVersion={version}><div className="account-page"><header className="workspace-head"><p className="eyebrow">A space that’s yours</p><h1>My account</h1><p>Your profile, your preferences, and the people you learn with.</p></header>
    <div className="settings-layout"><div className="account-sections space-y-7 rounded-xl border border-border bg-surface p-7">
      <form className="space-y-4" onSubmit={async event=>{
        event.preventDefault();setSaving(true);setDetailsError('');setDetailsSuccess('')
        try {
          const {data}=await api.put('/account',{name:name.trim()})
          const updated:User=data.data
          localStorage.setItem('currentUser',JSON.stringify(updated))
          setName(updated.name);setDetailsSuccess('Account details saved.')
        } catch(err) {setDetailsError(apiErrorMessage(err,'Could not save account details.'))}
        finally {setSaving(false)}
      }}>
        <h2 className="text-lg font-semibold">Account details</h2>
        <Input label="Full name" value={name} onChange={e=>setName(e.target.value)} required maxLength={100} autoComplete="name"/>
        <Input label="Email" value={user.email} readOnly hint="Your sign-in email."/>
        <p className="text-sm text-text-secondary">Account type: {user.role.toLowerCase()}</p>
        <Button type="submit" loading={saving}>Save details</Button>
        {detailsError && <p role="alert" className="text-error">{detailsError}</p>}
        {detailsSuccess && <p role="status">{detailsSuccess}</p>}
      </form>
      {role==='TUTOR' && <Link to="/tutor/setup" className="block text-primary underline">Edit teaching profile, subjects, and hourly rate ↗</Link>}
      {role==='USER' && <><Link className="sb-link-button" to="/become-teacher">Become a teacher</Link><StudentDetails/><SkillMatches/></>}
      {role==='USER' && <section id="saved-tutors" className="scroll-mt-6"><h2 className="font-semibold">Saved tutors</h2>
        {favourites.length ? favourites.map(f=><Link className="block py-2 text-primary underline" key={f.tutorId} to={`/tutors/${f.tutorId}`}>{f.name}</Link>) : <p className="text-sm">Save tutors from their profiles to find them here.</p>}
      </section>}
      <section id="profile-photo" className="scroll-mt-24 space-y-3" aria-labelledby="profile-photo-heading">
      <h2 id="profile-photo-heading" className="text-lg font-semibold">Display picture (DP)</h2>
      <Avatar name={user.name} userId={user.id} version={version} size="lg"/>
      <p className="text-sm text-text-secondary">Add or change your profile photo. Choose a JPG, PNG, or WebP up to 12 MB. Your photo is cropped to a square and saved automatically.</p>
      <label className="block font-semibold">Profile photo<input className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:font-semibold file:text-text-on-primary" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={async e=>{
         const file=e.target.files?.[0]; if(!file)return
         const input=e.currentTarget
         setStatus('')
         setBusy(true)
        try{const form=new FormData();form.append('image',await makePhoto(file),'profile.jpg')
          await api.put('/account/photo',form,{headers:{'Content-Type':'multipart/form-data'}});update(Date.now());setStatus('Photo saved.')
        }catch(err){setStatus(apiErrorMessage(err,'Could not save photo.'))}finally{setBusy(false);input.value=''}
       }}/></label>
      </section>
      {role==='TUTOR' && <form onSubmit={async e=>{
        e.preventDefault();setBusy(true)
        try{await api.put('/account/intro-video',{url:video});setStatus('Intro video saved.')}catch(err){setStatus(apiErrorMessage(err,'Could not save video.'))}finally{setBusy(false)}
      }}><Input label="Tutor introduction video URL" value={video} type="url" onChange={e=>setVideo(e.target.value)} hint="Use a public YouTube or HTTPS video link. Leave blank to remove."/><Button className="mt-3" type="submit" disabled={busy}>Save video</Button></form>}
      <GoogleButton link done={()=>setStatus('Google account connected.')}/>
      <p aria-live="polite">{status}</p>
    </div><aside className="settings-aside sb-panel"><Avatar name={user.name} userId={user.id} version={version} size="lg"/><h2>{user.name}</h2><p>{user.role.toLowerCase()} account</p><nav aria-label="Account shortcuts"><a href="#profile-photo">Update your photo</a>{role === 'USER' && <><a href="#saved-tutors">Your saved tutors</a><Link to="/discover">Find your next tutor</Link></>}{role === 'TUTOR' && <><Link to="/tutor/setup">Teaching profile</Link><Link to="/tutor/availability">Manage availability</Link></>}<Link to={role === 'ADMIN' ? '/admin/accounts' : '/bookings'}>{role === 'ADMIN' ? 'Manage accounts' : 'View your lessons'}</Link><Link to="/#faq">Help & FAQs</Link></nav></aside></div></div></AppShell>
}
