import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../services/api'
import type { ApiResponse } from '../types'
import { Button } from './ui/Button'
import { Avatar } from './ui/Avatar'
import { isLiveConnected, sendLive, subscribeLive } from '../services/realtime'
import { useCall } from './CallProvider'
import { apiErrorMessage,getStoredUser } from '../services/auth'
import { listRequests,type CommunicationRequest } from '../services/requests'
import { Link } from 'react-router-dom'

interface Message { id: string; senderId: string; body: string; attachmentId?:string; createdAt?: string; deliveredAt?: string; readAt?: string }

export function BookingChat({ bookingId, userId, partner, direct=false }: { bookingId: string; userId: string; partner: string; direct?: boolean }) {
  const path = direct ? `/inbox/${bookingId}` : `/bookings/${bookingId}/messages`
  const calls = useCall()
  const teacher=getStoredUser()?.role==='TUTOR'
  const [info,setInfo]=useState(false),[emoji,setEmoji]=useState(false),[sessions,setSessions]=useState<CommunicationRequest[]>([])
  const upload=useRef<HTMLInputElement>(null)
  useEffect(()=>{if(direct)void listRequests().then(r=>setSessions(r.filter(s=>s.request.studentId===bookingId||s.request.tutorId===bookingId))).catch(()=>{})},[bookingId,direct])
  const [online,setOnline] = useState(false)
  const [typing,setTyping] = useState(false)
  const typingTimer = useRef<number>()
  const lastTyping = useRef(0)
  const input = useRef<HTMLTextAreaElement>(null)
  const [hasOlder,setHasOlder] = useState(true)
  const initialized=useRef(false)
  const [olderLoading,setOlderLoading] = useState(false)
  const [history,setHistory] = useState<{id:string;state:string;video:boolean;createdAt:string;callerId:string;calleeId:string}[]>([])
  const [messages, setMessages] = useState<Message[] | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sendError, setSendError] = useState('')
  const [live, setLive] = useState(false)
  const sequence = useRef(0)
  const scrollArea = useRef<HTMLOListElement>(null)
  const follow = useRef(true)
  const composer = useRef<HTMLFormElement>(null)
  const [unseen, setUnseen] = useState(false)
  const latest = messages?.[messages.length - 1]?.id
  useEffect(() => {
    if (follow.current && scrollArea.current) scrollArea.current.scrollTop = scrollArea.current.scrollHeight
    else if (latest) setUnseen(true)
  }, [latest])
  const refresh = useCallback(async () => {
    const seq = ++sequence.current
    try {
      const { data } = await api.get<ApiResponse<Message[]>>(path)
      if (!data.data) throw new Error()
      if (seq === sequence.current) {
        const incoming = data.data
        if(!initialized.current){setHasOlder(incoming.length===50);initialized.current=true}
        setMessages(previous => {
          const merged = new Map(previous?.map(m => [m.id,m]) ?? [])
          incoming.forEach(m => merged.set(m.id,m))
          return [...merged.values()].sort((a,b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id))
        })
        setError('')
        if (direct && follow.current && document.visibilityState === 'visible') {
          const ids = incoming.filter(m => m.senderId !== userId && !m.readAt).map(m => m.id)
          if (ids.length) void api.post(`${path}/read`, { ids }).catch(() => {})
        }
      }
    } catch {
      if (seq === sequence.current) setError('Could not load the conversation.')
    }
  }, [path, direct, userId])

  useEffect(() => {
    void refresh()
    if (direct) {
      setLive(isLiveConnected())
      input.current?.focus({preventScroll:true})
      const presence = () => api.get(`${path}/presence`).then(({data})=>setOnline(data.data)).catch(()=>setOnline(false))
      const history = () => api.get('/calls').then(({data})=>setHistory(data.data.filter((c: {callerId:string;calleeId:string}) => c.callerId===bookingId || c.calleeId===bookingId))).catch(()=>{})
      void presence(); void history()
      const unsubscribe = subscribeLive(event => {
        if (event.type === 'connected') { setLive(true); void refresh(); void presence() }
        if (event.type === 'disconnected') setLive(false)
        if (['message','receipt'].includes(event.type) && event.data?.peer === bookingId) void refresh()
        if (event.type === 'call') void history()
        if (event.type === 'typing' && event.data?.peer === bookingId) {
          setTyping(true); clearTimeout(typingTimer.current)
          typingTimer.current = window.setTimeout(()=>setTyping(false),3000)
        }
      })
      const onFocus = () => { void refresh(); void presence() }
      window.addEventListener('focus',onFocus)
      const timer = window.setInterval(()=>{void refresh();void presence()},10000)
      return () => { sequence.current++; clearInterval(timer); clearTimeout(typingTimer.current); unsubscribe();window.removeEventListener('focus',onFocus) }
    }
    const url = new URL(api.getUri({ url: `/live/bookings/${bookingId}` }), window.location.origin)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    const token = localStorage.getItem('accessToken')
    let socket: WebSocket | undefined
    let stopped = false
    const connect = () => {
      if (socket && socket.readyState !== WebSocket.CLOSED) return
      socket = new WebSocket(url, token ? ['skillbook.chat', `bearer.${token}`] : ['skillbook.chat'])
      socket.onopen = () => { if (!stopped) { setLive(true); void refresh() } }
      socket.onmessage = () => { if (!stopped) void refresh() }
      socket.onclose = () => { if (!stopped) setLive(false) }
    }
    connect()
    const timer = window.setInterval(() => {
      if (socket?.readyState !== WebSocket.OPEN) { void refresh(); connect() }
    }, 10000)
    return () => { stopped = true; sequence.current++; clearInterval(timer); socket?.close() }
  }, [bookingId, direct, refresh])

  return <div className={`conversation-workspace ${info?'with-info':''}`}><section className="chat-panel">
    <header className="chat-heading">
      <Avatar name={partner} userId={direct ? bookingId : undefined} size="sm" />
      <div><h3 className="text-base font-semibold">{partner}</h3>
        <p className="text-xs text-text-secondary">{direct ? (typing ? 'Typing…' : online ? 'Online' : 'Offline') : 'Lesson conversation'} · {live ? 'Live updates' : 'Reconnecting / auto-refresh'}</p></div>
      {direct && <div className="ml-auto flex gap-2">
        {teacher&&<><button className="icon-button" aria-label="Audio call" disabled={calls.busy} onClick={()=>calls.start(bookingId,false)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2c-3-1-6-4-7-7l2-2-2-5Z"/></svg></button>
        <button className="icon-button" aria-label="Video call" disabled={calls.busy} onClick={()=>calls.start(bookingId,true)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="6" width="12" height="12" rx="3"/><path d="m15 10 6-3v10l-6-3"/></svg></button></>}
        <button className="icon-button" aria-label="Conversation details" aria-expanded={info} onClick={()=>setInfo(!info)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/></svg></button>
      </div>}
    </header>
    {error && <p role="alert">{error} <button type="button" onClick={refresh} className="underline">Retry</button></p>}
    <ol ref={scrollArea} onScroll={() => {
      const el = scrollArea.current
      if (el) { follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 70; if (follow.current) {setUnseen(false); if(direct) void refresh()} }
    }} aria-label="Chat messages" aria-live="polite" aria-relevant="additions" className="chat-timeline">
      {direct && hasOlder && !!messages?.length && <li><button disabled={olderLoading} className="text-sm underline" onClick={async()=>{
        setOlderLoading(true)
        const el=scrollArea.current, height=el?.scrollHeight ?? 0
        try {
          const {data}=await api.get(`${path}?before=${messages[0].id}`)
          setHasOlder(data.data.length===50)
          follow.current=false
          setMessages(previous=>[...data.data,...(previous ?? [])])
          requestAnimationFrame(()=>{if(el)el.scrollTop+=el.scrollHeight-height})
        } catch {setError('Could not load older messages.')} finally {setOlderLoading(false)}
      }}>{olderLoading?'Loading…':'Load older messages'}</button></li>}
      {messages?.map((m, i) => {
        const date = m.createdAt ? new Date(m.createdAt) : null
        const previous = messages[i - 1]?.createdAt
        const day = date?.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
        const newDay = day && (!previous || new Date(previous).toDateString() !== date?.toDateString())
        const mine = m.senderId === userId
        return <li key={m.id}>
          {newDay && <p className="chat-day">{day}</p>}
          <div className={`chat-bubble ${mine ? 'chat-bubble-mine' : ''}`}>
            <strong className="text-xs">{mine ? 'You' : partner}</strong>
            <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
            {m.attachmentId&&<PrivateImage id={m.attachmentId}/>}
            {date && <time dateTime={m.createdAt} className="chat-time">{date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>}
            {direct && mine && <span className="chat-time">{m.readAt ? 'Read' : m.deliveredAt ? 'Delivered' : 'Sent'}</span>}
          </div>
        </li>
      })}
      {!error && !messages?.length && <li className="chat-empty"><span aria-hidden="true">✉</span><h4>{messages ? 'A great lesson starts with a conversation' : 'Loading messages…'}</h4>
        {messages && <p>Say hello to {partner}, share your goals, or ask a question.</p>}</li>}
    </ol>
    {unseen && <button className="text-sm text-primary underline" onClick={() => {
      follow.current = true; setUnseen(false)
      if (scrollArea.current) scrollArea.current.scrollTop = scrollArea.current.scrollHeight
    }}>New messages ↓</button>}
    <form ref={composer} className="chat-composer" onSubmit={async e => {
      e.preventDefault()
      if (!draft.trim() || sending) return
      setSending(true); setSendError('')
      try { await api.post(path, { body: draft.trim() }); setDraft(''); follow.current = true; await refresh() }
      catch(e) { setSendError(apiErrorMessage(e,'Message could not be sent. Please try again.')) }
      finally { setSending(false) }
    }}>
      <label className="block text-sm font-semibold"><span className="sr-only">Your message</span>
        <textarea ref={input} value={draft} onChange={e => {
          setDraft(e.target.value)
          if(direct && Date.now()-lastTyping.current>1500) {lastTyping.current=Date.now();sendLive({type:'typing',peer:bookingId})}
        }} maxLength={2000} disabled={sending}
          rows={1} placeholder={`Message ${partner}…`}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); composer.current?.requestSubmit() } }}
          className="my-2 block w-full resize-none rounded-lg border border-border-input bg-surface p-3 focus:outline-none focus:ring-2 focus:ring-primary-ring" />
      </label>
      {sendError && <p role="alert">{sendError}</p>}
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-1 items-center">
          {direct&&<><button type="button" className="icon-button" aria-label="Attach image" disabled={sending} onClick={()=>upload.current?.click()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/></svg></button><input ref={upload} hidden type="file" accept="image/jpeg,image/png" onChange={async e=>{
            const file=e.target.files?.[0];if(!file)return
            setSending(true);setSendError('')
            try{const data=new FormData();data.append('image',file);await api.post(`${path}/attachments`,data);follow.current=true;await refresh()}
            catch(e){setSendError(apiErrorMessage(e,'Could not share image.'))}finally{setSending(false);if(upload.current)upload.current.value=''}
          }}/></>}
          <button type="button" className="icon-button" aria-label="Choose emoji" aria-expanded={emoji} onClick={()=>setEmoji(!emoji)}>☺</button>
          <span className="composer-hint">Shift + Enter for a new line</span>
        </div>
        <Button type="submit" loading={sending} disabled={!draft.trim()}>Send message ↗</Button>
      </div>
      {emoji&&<div className="emoji-picker" aria-label="Emoji picker">{['😊','👋','✨','👍','🙏','📚','🎉','💡'].map(value=><button type="button" key={value} onClick={()=>{setDraft(d=>(d+value).slice(0,2000));setEmoji(false);input.current?.focus()}}>{value}</button>)}</div>}
    </form>
  </section>{info&&<aside className="conversation-info" aria-label="Conversation details">
    <button className="icon-button ml-auto" aria-label="Close details" onClick={()=>setInfo(false)}>×</button>
    <Avatar name={partner} userId={bookingId} size="lg"/><h3>{partner}</h3><p className="text-sm text-text-secondary">Your learning connection</p>
    <h4>Sessions together</h4>{sessions.filter(s=>s.startAt&&s.request.state==='ACCEPTED').map(s=><Link key={s.request.id} to="/bookings" className="session-summary"><strong>{s.request.subject}</strong><span>{new Date(s.startAt!).toLocaleString()} · {s.request.kind.toLowerCase()}</span><span>{s.bookingStatus?.replace(/_/g,' ').toLowerCase()}</span></Link>)}
    {!sessions.some(s=>s.startAt&&s.request.state==='ACCEPTED')&&<p className="text-sm text-text-secondary">No accepted sessions yet.</p>}
    <h4>Shared images</h4><div className="shared-images">{messages?.filter(m=>m.attachmentId).map(m=><PrivateImage key={m.id} id={m.attachmentId!}/>)}</div>
    <h4>Recent calls</h4>{history.length?history.slice(0,10).map(c=><p className="text-xs mb-3" key={c.id}>{c.video?'Video':'Audio'} · {c.state.toLowerCase()}<br/>{new Date(c.createdAt).toLocaleString()}</p>):<p className="text-sm text-text-secondary">No calls yet.</p>}
    <h4>Privacy & support</h4><div className="grid gap-3 text-sm">
      <button onClick={()=>void api.put(`${path}/block`).then(()=>setSendError('Participant blocked.')).catch(()=>setSendError('Could not block participant.'))}>Block participant</button>
      <button onClick={()=>void api.delete(`${path}/block`).then(()=>{setSendError('Participant unblocked.');void refresh()}).catch(()=>setSendError('Could not unblock participant.'))}>Unblock participant</button>
      <button onClick={()=>{const reason=window.prompt('Describe the issue for SkillBook support:');if(reason)void api.post(`${path}/report`,{reason}).then(()=>setSendError('Report submitted.')).catch(()=>setSendError('Could not submit report.'))}}>Report a concern</button>
    </div>
  </aside>}</div>
}

function PrivateImage({id}:{id:string}) {
  const [url,setUrl]=useState(''),[error,setError]=useState(false)
  useEffect(()=>{let active=true,objectUrl='';void api.get(`/attachments/${id}`,{responseType:'blob'}).then(({data})=>{objectUrl=URL.createObjectURL(data);if(active)setUrl(objectUrl);else URL.revokeObjectURL(objectUrl)}).catch(()=>{if(active)setError(true)});return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}},[id])
  return url?<a href={url} target="_blank" rel="noreferrer"><img className="message-image" src={url} alt="Shared learning image"/></a>:<span className="text-xs">{error?'Image unavailable':'Loading image…'}</span>
}
