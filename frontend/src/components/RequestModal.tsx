import { useEffect,useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Avatar } from './ui/Avatar'
import { Button } from './ui/Button'
import { Modal } from './ui/Modal'
import api from '../services/api'
import { apiErrorMessage,getStoredUser } from '../services/auth'
import { authUrl } from '../services/navigation'

export function RequestModal({tutorId,name,subjects,onClose}:{tutorId:string;name:string;subjects:string[];onClose:()=>void}) {
  const navigate=useNavigate()
  const location = useLocation()
  const [subject,setSubject]=useState(subjects[0]||''),[reason,setReason]=useState(''),[intro,setIntro]=useState('')
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  useEffect(()=>{
    const saved=sessionStorage.getItem(`request:${tutorId}`)
    if(saved){try{const draft=JSON.parse(saved);setSubject(draft.subject);setReason(draft.reason);setIntro(draft.intro)}catch{/* discard invalid draft */}}
  },[tutorId])
  return <Modal title="Request a conversation" className="request-modal" onClose={onClose}>
    <Avatar userId={tutorId} name={name} size="lg"/>
    <p className="eyebrow mt-5">A good place to begin</p>
    <p className="text-text-secondary">Introduce yourself to {name}. Messaging opens when your teacher accepts.</p>
    <form className="request-form" onSubmit={async e=>{
      e.preventDefault()
      if(!getStoredUser()){
        sessionStorage.setItem(`request:${tutorId}`,JSON.stringify({subject,reason,intro}))
         const params = new URLSearchParams(location.pathname === `/tutors/${tutorId}` ? location.search : '')
         params.set('action', 'request')
         navigate(authUrl(`/tutors/${tutorId}?${params}`));return
      }
      setBusy(true);setError('')
      try{await api.post('/requests',{tutorId,subject,reason,introduction:intro});sessionStorage.removeItem(`request:${tutorId}`);navigate(`/inbox?tab=requests&to=${tutorId}&sent=1`)}
      catch(e){setError(apiErrorMessage(e,'Could not send request.'))}finally{setBusy(false)}
    }}>
      <label>Subject or skill<input autoFocus required maxLength={120} list="request-subjects" value={subject} onChange={e=>setSubject(e.target.value)}/></label>
      <datalist id="request-subjects">{subjects.map(s=><option key={s} value={s}/>)}</datalist>
      <label>What brings you here?<textarea required rows={3} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Tell your teacher what you'd like help with."/></label>
      <label>Introduction <span className="text-text-secondary">(optional)</span><textarea rows={2} maxLength={1000} value={intro} onChange={e=>setIntro(e.target.value)} placeholder="A little about you…"/></label>
      {error&&<p role="alert">{error}</p>}
      <Button type="submit" loading={busy}>Submit request</Button>
      <p className="text-xs text-text-secondary">Your introduction is only shared as part of this request.</p>
    </form>
  </Modal>
}
