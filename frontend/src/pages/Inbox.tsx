import { useEffect, useLayoutEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { BookingChat } from '../components/BookingChat'
import { Avatar } from '../components/ui/Avatar'
import api from '../services/api'
import { getStoredUser } from '../services/auth'
import { subscribeLive } from '../services/realtime'

interface Contact { id: string; name: string; preview?: string; unread?: number; online?: boolean }
export default function Inbox() {
  const user=getStoredUser()
  const [params,setParams]=useSearchParams()
  const peer=params.get('to')
  useLayoutEffect(()=>{
    if (window.matchMedia('(max-width: 700px)').matches)
      window.scrollTo({top:0,left:0,behavior:'instant'})
  },[peer])
  const [contacts,setContacts]=useState<Contact[]>([])
  const [error,setError]=useState('')
  const [search,setSearch]=useState('')
  const [loading,setLoading]=useState(true)
  const me=user?.id
  useEffect(()=>{
    if (!me) return
    let active=true
    const load=()=>api.get('/inbox').then(({data})=>{if(active){setContacts(data.data);setError('')}})
      .catch(()=>{if(active)setError('Could not load conversations.')})
      .finally(()=>{if(active)setLoading(false)})
    void load(); const timer=setInterval(load,5000)
    const unsubscribe=subscribeLive(e=>{if(['message','receipt','inbox','connected'].includes(e.type))void load()})
    return ()=>{active=false;clearInterval(timer);unsubscribe()}
  },[me])
  if(!user)return <Navigate to="/login" replace/>
  const partner=contacts.find(c=>c.id===peer)?.name || params.get('name') || 'Tutor'
  return <AppShell><h1 className="sr-only">Messages</h1>
    {error && <p role="alert">{error}</p>}
    <div className={`inbox-layout ${peer ? 'inbox-has-thread' : ''}`}>
      <nav aria-label="Conversations" className="inbox-sidebar">
        <div className="flex items-center justify-between"><h2 className="font-semibold">Conversations</h2><span className="text-xs text-text-secondary">{contacts.length}</span></div>
        <input type="search" aria-label="Search conversations" placeholder="Search conversations…" value={search} onChange={e=>setSearch(e.target.value)} className="my-4 w-full rounded-lg border border-border bg-surface-input p-3 text-sm" />
        {peer && !contacts.some(c=>c.id===peer) && <div className="conversation-item conversation-active"><Avatar size="sm" name={partner} userId={peer}/><div>{partner}<p className="text-xs text-text-secondary">New conversation</p></div></div>}
        {contacts.filter(c=>c.name.toLowerCase().includes(search.toLowerCase())).map(c=><button key={c.id} aria-current={peer===c.id ? 'true' : undefined} onClick={()=>setParams({to:c.id})} className={`conversation-item ${peer===c.id ? 'conversation-active' : ''}`}><Avatar size="sm" name={c.name} userId={c.id}/><div className="min-w-0 text-left"><p className="truncate font-semibold">{c.name} {c.online && <span aria-label="Online">●</span>}</p><p className="truncate text-xs text-text-secondary">{c.preview || 'Open conversation'}</p></div>{!!c.unread && <span className="unread-badge" aria-label={`${c.unread} unread messages`}>{c.unread}</span>}</button>)}
        {loading && <p className="text-sm">Loading conversations…</p>}
        {!loading && !contacts.length && <p className="mt-3 text-sm text-text-secondary">Your conversations will appear here.</p>}
        {search && contacts.length > 0 && !contacts.some(c=>c.name.toLowerCase().includes(search.toLowerCase())) && <p className="text-sm">No matching conversations.</p>}
        {user.role==='STUDENT' && <Link className="mt-6 block text-sm text-primary underline" to="/discover">Find a teacher to message ↗</Link>}
      </nav>
       <div className="inbox-thread">{peer && <button className="inbox-back" onClick={()=>setParams({})}>← All conversations</button>}{peer ?
        <BookingChat key={peer} direct bookingId={peer} userId={user.id} partner={partner}/> :
        <div className="chat-empty"><span aria-hidden="true">✉</span><h2>Your learning, in conversation</h2><p>Select a conversation{user.role==='STUDENT' && <> or <Link className="underline" to="/discover">find a tutor to message</Link></>}.</p></div>}</div>
    </div></AppShell>
}
