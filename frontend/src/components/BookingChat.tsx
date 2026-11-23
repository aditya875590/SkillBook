import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../services/api'
import type { ApiResponse } from '../types'
import { Button } from './ui/Button'
import { Avatar } from './ui/Avatar'

interface Message { id: string; senderId: string; body: string; createdAt?: string }

export function BookingChat({ bookingId, userId, partner, direct=false }: { bookingId: string; userId: string; partner: string; direct?: boolean }) {
  const path = direct ? `/inbox/${bookingId}` : `/bookings/${bookingId}/messages`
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
      if (seq === sequence.current) { setMessages(data.data); setError('') }
    } catch {
      if (seq === sequence.current) setError('Could not load the conversation.')
    }
  }, [path])

  useEffect(() => {
    void refresh()
    if (direct) {
      const timer = window.setInterval(refresh,4000)
      return () => { sequence.current++; clearInterval(timer) }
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

  return <section className="chat-panel">
    <header className="chat-heading">
      <Avatar name={partner} userId={direct ? bookingId : undefined} size="sm" />
      <div><h3 className="text-base font-semibold">{partner}</h3>
        <p className="text-xs text-text-secondary">{direct ? 'Direct conversation' : 'Lesson conversation'} · {live ? 'Live updates' : 'Auto-refresh'}</p></div>
    </header>
    {error && <p role="alert">{error} <button type="button" onClick={refresh} className="underline">Retry</button></p>}
    <ol ref={scrollArea} onScroll={() => {
      const el = scrollArea.current
      if (el) { follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 70; if (follow.current) setUnseen(false) }
    }} aria-label="Chat messages" aria-live="polite" aria-relevant="additions" className="chat-timeline">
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
            {date && <time dateTime={m.createdAt} className="chat-time">{date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>}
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
      catch { setSendError('Message could not be sent. Please try again.') }
      finally { setSending(false) }
    }}>
      <label className="block text-sm font-semibold">Your message
        <textarea value={draft} onChange={e => setDraft(e.target.value)} maxLength={2000} disabled={sending}
          rows={3} placeholder={`Message ${partner}…`}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); composer.current?.requestSubmit() } }}
          className="my-2 block w-full resize-y rounded-lg border border-border-input bg-surface p-3 focus:outline-none focus:ring-2 focus:ring-primary-ring" />
      </label>
      {sendError && <p role="alert">{sendError}</p>}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-text-secondary">Enter to send · Shift+Enter for a new line<br />{draft.length}/2000 · Latest 100 messages</p>
        <Button type="submit" loading={sending} disabled={!draft.trim()}>Send message ↗</Button>
      </div>
    </form>
  </section>
}
