import api from './api'

export interface LiveEvent { type: string; data?: any }
const listeners = new Set<(event: LiveEvent) => void>()
let socket: WebSocket | undefined
let stop: (() => void) | undefined
export function subscribeLive(listener: (event: LiveEvent) => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function emit(event: LiveEvent) { listeners.forEach(listener => listener(event)) }
export function sendLive(event: object): boolean {
  if (socket?.readyState !== WebSocket.OPEN) return false
  socket.send(JSON.stringify(event)); return true
}
export function isLiveConnected() { return socket?.readyState === WebSocket.OPEN }
export function connectLive() {
  stop?.()
  let closed = false, attempts = 0
  let retry: number | undefined
  const url = new URL(api.getUri({ url: '/live/events' }), window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  const connect = () => {
    if (closed) return
    const token = localStorage.getItem('accessToken')
    socket = new WebSocket(url, token ? ['skillbook.events', `bearer.${token}`] : ['skillbook.events'])
    socket.onopen = () => { attempts = 0; emit({ type: 'connected' }); sendLive({ type: 'ping' }) }
    socket.onmessage = event => { try { emit(JSON.parse(event.data)) } catch { /* invalid frame */ } }
    socket.onclose = () => {
      emit({ type: 'disconnected' })
      if (!closed) retry = window.setTimeout(connect, Math.min(15000, 1000 * 2 ** attempts++))
    }
    socket.onerror = () => socket?.close()
  }
  connect()
  const heartbeat = window.setInterval(() => sendLive({ type: 'ping' }), 15000)
  stop = () => { closed = true; clearTimeout(retry); clearInterval(heartbeat); socket?.close(); socket = undefined }
  return stop
}
