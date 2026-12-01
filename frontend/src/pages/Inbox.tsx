import { useEffect,useState,useCallback } from 'react'
import { Link,Navigate,useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { BookingChat } from '../components/BookingChat'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import api from '../services/api'
import { getStoredUser,apiErrorMessage } from '../services/auth'
import { subscribeLive } from '../services/realtime'
import { listRequests,requestAction,type CommunicationRequest } from '../services/requests'
import { fetchAvailability } from '../services/availability'
import type { AvailabilitySlot } from '../types'

interface Contact {id:string;name:string;preview?:string;unread:number;online:boolean;lastMessageAt?:string}
export default function Inbox() {
  const user=getStoredUser(),[params,setParams]=useSearchParams(),peer=params.get('to'),tab=params.get('tab')||'chats'
  const [contacts,setContacts]=useState<Contact[]>([]),[requests,setRequests]=useState<CommunicationRequest[]>([])
  const [error,setError]=useState(''),[search,setSearch]=useState(''),[loading,setLoading]=useState(true)
  const me=user?.id
  const load=useCallback(async()=>{
    try{const [c,r]=await Promise.all([api.get('/inbox'),listRequests()]);setContacts(c.data.data);setRequests(r);setError('')}
    catch{setError('Could not load your workspace. Please retry.')}finally{setLoading(false)}
  },[])
  useEffect(()=>{
    void load();const timer=setInterval(load,15000)
    const unsubscribe=subscribeLive(e=>{if(['message','receipt','inbox','request','connected'].includes(e.type))void load()})
    return()=>{clearInterval(timer);unsubscribe()}
  },[me,load])
  // Use visualViewport for on-screen keyboards without scrolling the document.
  useEffect(()=>{
    const resize=()=>document.documentElement.style.setProperty('--workspace-height',`${window.visualViewport?.height??window.innerHeight}px`)
    resize();window.visualViewport?.addEventListener('resize',resize)
    return()=>{window.visualViewport?.removeEventListener('resize',resize);document.documentElement.style.removeProperty('--workspace-height')}
  },[])
  if(!user)return <Navigate to="/login" replace/>
  const teacher=user.role==='TUTOR',selected=contacts.find(c=>c.id===peer)
  const related=requests.filter(r=>(teacher?r.request.studentId:r.request.tutorId)===peer)
  const request=related.find(r=>r.request.id===params.get('request'))||related.find(r=>r.request.state==='PENDING')||related[0]
  const unread=requests.filter(r=>r.request.state==='PENDING'&&!r.request.seen).length
  const showChat=!!selected&&(tab==='chats'||request?.request.state==='ACCEPTED')
  return <AppShell><h1 className="sr-only">Messages</h1>
    {error&&<p role="alert">{error} <button onClick={load}>Retry</button></p>}
    <div className={`inbox-layout ${peer?'inbox-has-thread':''}`}>
      <nav aria-label="Conversations" className="inbox-sidebar">
        <div className="workspace-title"><div><p className="eyebrow">Your learning circle</p><h2>Messages<span className="status-dot"/></h2></div><Avatar name={user.name} userId={user.id} size="sm"/></div>
        <input type="search" aria-label="Search conversations" placeholder="Search people or subjects" value={search} onChange={e=>setSearch(e.target.value)} className="conversation-search"/>
        <div className="workspace-tabs" role="tablist" aria-label="Message views">
          <button role="tab" aria-selected={tab==='chats'} onClick={()=>setParams({tab:'chats'})}>Chats</button>
          <button role="tab" aria-selected={tab==='requests'} onClick={()=>setParams({tab:'requests'})}>Requests {teacher&&unread>0&&<span className="unread-badge">{unread}</span>}</button>
        </div>
        <div className="conversation-list">
          {loading&&[1,2,3].map(n=><div key={n} className="conversation-skeleton" aria-label="Loading conversation"/>)}
          {tab==='chats'?contacts.filter(c=>c.name.toLowerCase().includes(search.toLowerCase())).map(c=><button key={c.id} aria-current={peer===c.id?'true':undefined} onClick={()=>setParams({to:c.id})} className={`conversation-item ${peer===c.id?'conversation-active':''}`}>
            <span className="relative"><Avatar name={c.name} userId={c.id} size="sm"/>{c.online&&<span className="avatar-online" aria-label="Online"/>}</span>
            <div className="min-w-0 flex-1 text-left"><div className="flex justify-between gap-2"><strong className="truncate">{c.name}</strong><time className="conversation-time">{c.lastMessageAt&&new Date(c.lastMessageAt).toLocaleDateString([], {month:'short',day:'numeric'})}</time></div><p className="truncate text-sm text-text-secondary">{c.preview}</p></div>
            {!!c.unread&&<span className="unread-badge">{c.unread}</span>}
          </button>):requests.filter(r=>`${r.studentName} ${r.tutorName} ${r.request.subject}`.toLowerCase().includes(search.toLowerCase())).map(r=>{
            const id=teacher?r.request.studentId:r.request.tutorId,name=teacher?r.studentName:r.tutorName
            return <button key={r.request.id} className={`conversation-item ${request?.request.id===r.request.id&&peer?'conversation-active':''}`} onClick={()=>{setParams({tab:'requests',to:id,request:r.request.id});if(teacher&&!r.request.seen)void requestAction(r.request.id,'seen').then(load)}}>
              <Avatar name={name} userId={id} size="sm"/><div className="min-w-0 flex-1 text-left"><strong>{name}</strong><p className="truncate text-sm text-text-secondary">{r.request.subject} · {r.request.kind.toLowerCase()}</p><span className={`request-chip state-${r.request.state.toLowerCase()}`}>{r.request.state.toLowerCase()}</span></div>
              {teacher&&!r.request.seen&&r.request.state==='PENDING'&&<span className="status-dot"/>}
            </button>
          })}
          {!loading&&!(tab==='chats'?contacts:requests).length&&<div className="sidebar-empty"><h3>{tab==='chats'?'Make room for a good conversation.':'All caught up.'}</h3><p>{tab==='chats'?'Accepted requests appear here, ready for a hello.':'New requests and their updates will appear here.'}</p></div>}
        </div>
        {user.role==='STUDENT'&&<Link className="workspace-discover" to="/discover">Find your next teacher <span>↗</span></Link>}
      </nav>
      <div className="inbox-thread">
        {peer&&<button className="inbox-back" onClick={()=>setParams({tab})}>← {tab==='requests'?'Requests':'Messages'}</button>}
        {peer&&showChat?<BookingChat key={peer} direct bookingId={peer} userId={user.id} partner={selected.name}/>:
          peer&&request?<RequestPanel key={request.request.id} item={request} teacher={teacher} sent={params.has('sent')} onAction={async action=>{
            const result=await requestAction(request.request.id,action);await load()
            if(result.request.state==='ACCEPTED')setParams({to:peer})
          }} onRefresh={load}/>:
          <div className="workspace-empty"><div className="empty-orbit">✉</div><p className="eyebrow">Meaningful connections. Better learning.</p><h2>Your next chapter<br/>starts with a hello.</h2><p>{peer?'A teacher must accept your request before you can message.':'Choose a chat or review a request to get started.'}</p>{user.role==='STUDENT'&&<Link className="action" to={peer?`/tutors/${peer}?action=request`:'/discover'}>{peer?'Request a conversation':'Explore teachers'} ↗</Link>}</div>}
      </div>
    </div>
  </AppShell>
}

function RequestPanel({item,teacher,sent,onAction,onRefresh}:{item:CommunicationRequest;teacher:boolean;sent:boolean;onAction:(action:string)=>Promise<void>;onRefresh:()=>Promise<void>}) {
  const r=item.request,[busy,setBusy]=useState(false),[error,setError]=useState(''),[slots,setSlots]=useState<AvailabilitySlot[]|null>(null),[slot,setSlot]=useState('')
  const name=teacher?item.studentName:item.tutorName,id=teacher?r.studentId:r.tutorId
  const act=async(action:string)=>{setBusy(true);setError('');try{await onAction(action)}catch(e){setError(apiErrorMessage(e,'Could not update request.'))}finally{setBusy(false)}}
  return <section className="request-detail" aria-label="Request details">
    <div className="request-detail-inner"><Avatar name={name} userId={id} size="lg"/><p className="eyebrow mt-5">{r.kind.toLowerCase()} request</p>
      <h2>{teacher?`Meet ${name}`:r.state==='PENDING'?'Waiting for teacher approval':`Request ${r.state.toLowerCase()}`}</h2>
      <p className="text-text-secondary">{teacher?'A new learning journey could begin here.':r.state==='PENDING'?'Your request has been sent. Messaging will become available once the teacher accepts.':r.state==='DECLINED'?'This teacher couldn’t accept your request. Explore other teachers to find your match.':'You can review your request details below.'}</p>
      {sent&&r.state==='PENDING'&&<p role="status" className="request-confirmation">Your conversation request has been sent. You can start messaging once the teacher accepts.</p>}
      <div className="request-summary"><div className="flex justify-between gap-2"><strong>{name}</strong><span className={`request-chip state-${r.state.toLowerCase()}`}>{r.state.toLowerCase()}</span></div>
        <dl><dt>Subject</dt><dd>{r.subject}</dd><dt>Purpose</dt><dd>{r.reason}</dd>{r.introduction&&<><dt>Introduction</dt><dd>{r.introduction}</dd></>}
          {item.startAt&&<><dt>Scheduled session</dt><dd>{new Date(item.startAt).toLocaleString()}<br/>{Intl.DateTimeFormat().resolvedOptions().timeZone} · {Math.round((Date.parse(item.endAt!)-Date.parse(item.startAt))/60000)} minutes · {r.video?'Video':'Audio'}</dd><dt>Price</dt><dd>{item.amount?`${item.currency} ${item.amount}`:'Free'} · Payment after acceptance</dd></>}
          <dt>Requested</dt><dd>{new Date(r.createdAt).toLocaleString()}</dd><dt>Approval deadline</dt><dd>{new Date(r.expiresAt).toLocaleString()}</dd>
        </dl>
      </div>
      {error&&<p role="alert">{error}</p>}
      {r.state==='PENDING'&&<div className="request-actions">{teacher?<><Button loading={busy} onClick={()=>act('accept')}>Accept request</Button><Button variant="secondary" disabled={busy} onClick={()=>act('decline')}>Decline</Button>
        {r.kind==='CONSULTATION'&&<button className="text-primary underline" onClick={async()=>{try{setSlots(await fetchAvailability(r.tutorId,new Date().toISOString(),new Date(Date.now()+30*86400000).toISOString()))}catch{setError('Could not load availability.')}}}>Reschedule</button>}</>:<Button variant="secondary" loading={busy} onClick={()=>act('cancel')}>Cancel request</Button>}</div>}
      {slots&&<form className="request-form" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await requestAction(r.id,'reschedule',slot);setSlots(null);await onRefresh()}catch(e){setError(apiErrorMessage(e,'Could not reschedule.'))}finally{setBusy(false)}}}><label>Available times · {Intl.DateTimeFormat().resolvedOptions().timeZone}<select required value={slot} onChange={e=>setSlot(e.target.value)}><option value="">Choose a time</option>{slots.filter(s=>s.status==='AVAILABLE'&&Date.parse(s.endAt)-Date.parse(s.startAt)===Date.parse(item.endAt!)-Date.parse(item.startAt!)).map(s=><option key={s.id} value={s.id}>{new Date(s.startAt).toLocaleString()}</option>)}</select></label><Button loading={busy}>Update consultation time</Button></form>}
    </div>
  </section>
}
