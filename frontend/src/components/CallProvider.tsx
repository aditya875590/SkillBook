import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import api from '../services/api'
import { listRequests,type CommunicationRequest } from '../services/requests'
import { Avatar } from './ui/Avatar'
import { apiErrorMessage, getStoredUser } from '../services/auth'
import { connectLive, sendLive, subscribeLive } from '../services/realtime'

interface Call { id: string; callerId: string; calleeId: string; video: boolean; state: string; connectedAt?: string }
const active = (call?: Call | null) => !!call && ['INITIATED','RINGING','ACCEPTED','CONNECTING','CONNECTED'].includes(call.state)
const Context = createContext<{ start: (peer: string, video: boolean) => void; busy: boolean }>({ start: () => {}, busy: false })
export const useCall = () => useContext(Context)

export function CallProvider({ children }: { children: ReactNode }) {
  useLocation() // Re-evaluate the authenticated user after navigation/login.
  const user = getStoredUser()
  const [call, setCall] = useState<Call | null>(null)
  const current = useRef<Call | null>(null)
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const [muted, setMuted] = useState(false), [cameraOff, setCameraOff] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [duration, setDuration] = useState(0)
  const [peerName,setPeerName] = useState('Participant')
  const [session,setSession]=useState<CommunicationRequest>()
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const local = useRef<MediaStream>(), remote = useRef(new MediaStream()), screen = useRef<MediaStream>()
  const pc = useRef<RTCPeerConnection>()
  const localVideo = useRef<HTMLVideoElement>(null), remoteVideo = useRef<HTMLVideoElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const candidates = useRef<RTCIceCandidateInit[]>([])
  const offered = useRef(false), restarting = useRef(false), recovery = useRef<number>()
  const mediaGeneration = useRef(0)
  const uid = user?.id
  const update = (value: Call | null) => {
    if (value && current.current?.id === value.id) {
      // HTTP responses and WebSocket notifications may arrive in a different order.
      if (!active(current.current) && active(value)) return
      const stages = ['INITIATED','RINGING','ACCEPTED','CONNECTING','CONNECTED']
      if (active(value) && stages.indexOf(value.state) < stages.indexOf(current.current.state)) return
    }
    current.current = value; setCall(value)
  }
  const cleanup = () => {
    mediaGeneration.current++
    clearTimeout(recovery.current)
    pc.current?.close(); pc.current = undefined
    local.current?.getTracks().forEach(t => t.stop()); local.current = undefined
    screen.current?.getTracks().forEach(t => t.stop()); screen.current = undefined
    remote.current.getTracks().forEach(t => t.stop()); remote.current = new MediaStream()
    candidates.current = []; offered.current = false; restarting.current = false
    setMuted(false); setCameraOff(false); setSharing(false)
  }
  const action = async (name: string, id = current.current?.id) => {
    if (!id) return
    const { data } = await api.post(`/calls/${id}`, { action: name })
    if (current.current?.id === id) { update(data.data); if(!active(data.data)) cleanup() }
    return data.data as Call
  }
  const end = async (failed = false) => {
    const id = current.current?.id
    cleanup()
    try { await action(failed ? 'fail' : 'end', id) }
    catch { setError('Call stopped locally. The server will close it after the heartbeat expires.'); update(null) }
  }
  const media = async (video: boolean) => {
    const generation = mediaGeneration.current
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Calling requires HTTPS (or localhost) and media permissions.')
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video })
    if (generation !== mediaGeneration.current) {
      stream.getTracks().forEach(track => track.stop())
      throw new Error('Call ended while requesting media permission.')
    }
    local.current = stream
    if (localVideo.current) localVideo.current.srcObject = stream
    setDevices(await navigator.mediaDevices.enumerateDevices())
  }
  const signal = (kind: string, payload: object) => {
    if (!sendLive({ type: 'signal', callId: current.current?.id, kind, payload })) throw new Error('Signaling disconnected. Reconnecting…')
  }
  const offer = async (restart = false) => {
    if (!pc.current || restarting.current) return
    restarting.current = true
    try {
      const description = await pc.current.createOffer({ iceRestart: restart })
      await pc.current.setLocalDescription(description)
      signal('offer', description)
    } finally { restarting.current = false }
  }
  const prepare = async () => {
    if (pc.current) return pc.current
    const generation = mediaGeneration.current
    const { data } = await api.get('/calls/ice')
    if (generation !== mediaGeneration.current || !active(current.current)) throw new Error('Call has ended.')
    if (pc.current) return pc.current
    const connection = new RTCPeerConnection({ iceServers: data.data })
    pc.current = connection
    local.current?.getTracks().forEach(track => connection.addTrack(track, local.current!))
    connection.onicecandidate = e => { if (e.candidate) { try { signal('ice', e.candidate.toJSON()) } catch { /* ICE restart after reconnect */ } } }
    connection.ontrack = e => {
      if (!remote.current.getTracks().some(t => t.id === e.track.id)) remote.current.addTrack(e.track)
      if (remoteVideo.current) { remoteVideo.current.srcObject = remote.current; void remoteVideo.current.play().catch(() => setError('Tap the remote video to enable audio.')) }
    }
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'connected') {
        clearTimeout(recovery.current); setError('')
        void action('connected').catch(() => {})
      }
      if (['disconnected','failed'].includes(connection.connectionState)) {
        setError('Connection interrupted. Trying to reconnect…')
        if (current.current?.callerId === uid) void offer(true).catch(() => {})
        clearTimeout(recovery.current)
        recovery.current = window.setTimeout(() => { if (connection.connectionState !== 'connected') void end(true) }, 25000)
      }
    }
    return connection
  }
  const start = async (peer: string, video: boolean) => {
    if (active(current.current) || working) return
    setWorking(true); setError(''); cleanup()
    try {
      await media(video)
      const { data } = await api.post('/calls', { peer, video })
      update(data.data)
      if (!active(data.data)) cleanup()
    } catch (e) { cleanup(); setError(apiErrorMessage(e, 'Could not start call. Check microphone/camera permissions.')) }
    finally { setWorking(false) }
  }
  const accept = async () => {
    setWorking(true); setError('')
    try { await media(!!current.current?.video); await prepare(); await action('accept') }
    catch (e) { setError(apiErrorMessage(e, 'Microphone/camera permission was denied.')); await end(true) }
    finally { setWorking(false) }
  }
  useEffect(() => {
    if(call?.id) {
      let mounted=true
      api.get(`/calls/${call.id}`).then(({data})=>{if(mounted)setPeerName(data.data.peerName)}).catch(()=>{})
      setSession(undefined)
      const peer=call.callerId===uid?call.calleeId:call.callerId
      void listRequests().then(rows=>{
        if(mounted)setSession(rows.filter(r=>r.request.state==='ACCEPTED'&&r.startAt&&Date.parse(r.endAt!)>Date.now()&&(r.request.studentId===peer||r.request.tutorId===peer)).sort((a,b)=>Date.parse(a.startAt!)-Date.parse(b.startAt!))[0])
      }).catch(()=>{})
      const previous=document.activeElement as HTMLElement | null
      panel.current?.querySelector<HTMLElement>('button')?.focus()
      return ()=>{mounted=false;previous?.focus({preventScroll:true})}
    }
  },[call?.id])
  useEffect(() => {
    if (!uid || user?.role === 'ADMIN') return
    let chain = Promise.resolve()
    const unsubscribe = subscribeLive(event => {
      chain = chain.then(async () => {
        if (event.type === 'call') {
          const next = event.data as Call
          if (active(current.current) && current.current?.id !== next.id) return
          update(next)
          if (!active(next)) { cleanup(); return }
          if (next.state === 'ACCEPTED' && next.callerId === uid && !offered.current) {
            offered.current = true; await prepare(); await offer()
          }
        } else if (event.type === 'signal' && event.data.callId === current.current?.id && active(current.current)) {
          const { kind, payload } = event.data
          const connection = await prepare()
          if (kind === 'ice') {
            if (connection.remoteDescription) await connection.addIceCandidate(payload)
            else candidates.current.push(payload)
          } else {
            await connection.setRemoteDescription(payload)
            for (const candidate of candidates.current.splice(0)) await connection.addIceCandidate(candidate)
            if (kind === 'offer') {
              const answer = await connection.createAnswer()
              await connection.setLocalDescription(answer); signal('answer', answer)
            }
          }
        } else if (event.type === 'connected') {
          const { data } = await api.get('/calls')
          const ringing = (data.data as Call[]).find(c => c.state === 'RINGING' && c.calleeId === uid)
          if (!active(current.current) && ringing) update(ringing)
          if (pc.current && current.current?.callerId === uid && current.current?.state === 'CONNECTED') await offer(true)
        }
      }).catch(e => { setError(apiErrorMessage(e, 'Call connection failed.')); if (active(current.current)) void end(true) })
    })
    const disconnect = connectLive()
    const heartbeat = window.setInterval(() => { if (active(current.current)) void action('heartbeat').catch(() => {}) }, 10000)
    const unload = () => {
      if (!active(current.current)) return
      const url = api.getUri({ url: `/calls/${current.current!.id}` })
      void fetch(url, { method: 'POST', credentials: 'include', keepalive: true,
        headers: { 'Content-Type': 'application/json', 'X-SkillBook-Session': 'cookie' }, body: JSON.stringify({ action: 'end' }) })
      cleanup()
    }
    window.addEventListener('pagehide', unload)
    return () => { unsubscribe(); disconnect(); clearInterval(heartbeat); window.removeEventListener('pagehide', unload); cleanup(); update(null) }
  }, [uid])
  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = local.current ?? null
    if (remoteVideo.current) remoteVideo.current.srcObject = remote.current
    const timer = window.setInterval(() => setDuration(call?.connectedAt ? Math.max(0, Math.floor((Date.now() - Date.parse(call.connectedAt)) / 1000)) : 0), 1000)
    return () => clearInterval(timer)
  }, [call?.id, call?.connectedAt])
  const switchDevice = async (kind: 'audio' | 'video', deviceId: string) => {
    const generation = mediaGeneration.current
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ [kind]: { deviceId: { exact: deviceId } } })
      if(generation !== mediaGeneration.current) {stream.getTracks().forEach(t=>t.stop());return}
      const track = stream.getTracks()[0]
      const sender = pc.current?.getSenders().find(s => s.track?.kind === kind)
      try { await sender?.replaceTrack(track) } catch (e) { track.stop(); throw e }
      local.current?.getTracks().filter(t => t.kind === kind).forEach(t => { t.stop(); local.current?.removeTrack(t) })
      track.enabled = kind === 'audio' ? !muted : !cameraOff
      local.current?.addTrack(track)
      if (localVideo.current) localVideo.current.srcObject = new MediaStream(local.current?.getTracks() ?? [])
    } catch { setError('Could not switch device. Check permissions and try again.') }
  }
  const shareScreen = async () => {
    const generation = mediaGeneration.current
    try {
      const sender = pc.current?.getSenders().find(s => s.track?.kind === 'video')
      if (!sender) throw new Error('Screen sharing is available during video calls.')
      if (screen.current) {
        screen.current.getTracks().forEach(t => t.stop()); screen.current = undefined
        await sender.replaceTrack(local.current?.getVideoTracks()[0] ?? null); setSharing(false); return
      }
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      if(generation !== mediaGeneration.current) {stream.getTracks().forEach(t=>t.stop());return}
      screen.current = stream
      try { await sender.replaceTrack(stream.getVideoTracks()[0]) } catch (e) { stream.getTracks().forEach(t => t.stop()); screen.current = undefined; throw e }
      setSharing(true)
      stream.getVideoTracks()[0].onended = () => { void sender.replaceTrack(local.current?.getVideoTracks()[0] ?? null).catch(()=>{}); screen.current = undefined; setSharing(false) }
    } catch (e) { setError(apiErrorMessage(e, 'Screen sharing cancelled or unavailable.')) }
  }
  return <Context.Provider value={{ start: (peer, video) => { void start(peer, video) }, busy: working || active(call) }}>
    {children}
    {error && !call && <div role="alert" className="call-toast">{error}<button onClick={() => setError('')}>Dismiss</button></div>}
    {call && <div className="call-overlay" role="dialog" aria-modal="true" aria-label="SkillBook call" ref={panel} onKeyDown={event=>{
      if(event.key!=='Tab')return
      const controls=panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled)')
      if(!controls?.length)return
      const first=controls[0],last=controls[controls.length-1]
      if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus()}
      else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus()}
    }}>
      <header><h2>{call.video ? 'Video' : 'Audio'} call · {peerName}</h2><p role="status">{call.state.replace(/_/g,' ')} {call.connectedAt && active(call) && `· ${Math.floor(duration / 60)}:${String(duration % 60).padStart(2,'0')}`}</p></header>
      {session&&<p className="text-sm">Upcoming {session.request.kind.toLowerCase()}: {session.request.subject} · {new Date(session.startAt!).toLocaleString()} ({Intl.DateTimeFormat().resolvedOptions().timeZone})</p>}
      {(!call.video||call.state==='RINGING')&&<div className="call-identity"><Avatar name={peerName} userId={call.callerId===uid?call.calleeId:call.callerId} size="lg"/><h3>{peerName}</h3><p>{call.state==='RINGING'?(call.calleeId===uid?'Your teacher is calling…':'Waiting for an answer…'):'Your learning, connected.'}</p></div>}
      {call.state==='MISSED' && <p>The participant is offline or did not answer. You can leave a message.</p>}
      {call.state==='BUSY' && <p>A participant is already on another call. Please try again later.</p>}
      {error && <p role="alert">{error}</p>}
      <div className={`call-media ${!call.video ? 'call-audio' : ''}`}>
        <video ref={remoteVideo} autoPlay playsInline aria-label="Remote participant" onClick={() => void remoteVideo.current?.play()} />
        <video ref={localVideo} autoPlay playsInline muted aria-label="Your camera preview" />
      </div>
      <div className="call-controls">
        {call.state === 'RINGING' && call.calleeId === uid && <>
          <button disabled={working} onClick={() => void accept()}>Accept {call.video ? 'video' : 'audio'} call</button>
          <button disabled={working} onClick={() => void action('reject').catch(() => setError('Could not reject call.'))}>Reject</button>
        </>}
        {active(call) && <>
          <button aria-pressed={muted} onClick={() => { local.current?.getAudioTracks().forEach(t => { t.enabled = muted }); setMuted(!muted) }}>{muted ? 'Unmute' : 'Mute'}</button>
          {call.video && <>
            <button aria-pressed={cameraOff} onClick={() => { local.current?.getVideoTracks().forEach(t => { t.enabled = cameraOff }); setCameraOff(!cameraOff) }}>{cameraOff ? 'Enable camera' : 'Disable camera'}</button>
            <button disabled={call.state !== 'CONNECTED'} onClick={() => void shareScreen()}>{sharing ? 'Stop sharing' : 'Share screen'}</button>
            <button onClick={() => void panel.current?.requestFullscreen().catch(() => setError('Full screen unavailable.'))}>Full screen</button>
          </>}
          <button aria-label="End call" onClick={() => void end()}>End call</button>
        </>}
        {!active(call) && <button onClick={() => { cleanup(); update(null); setError('') }}>Close</button>}
      </div>
      {active(call) && local.current && <div className="call-devices">
        {(['audio','video'] as const).filter(kind => kind === 'audio' || call.video).map(kind => <label key={kind}>{kind === 'audio' ? 'Microphone' : 'Camera'}
          <select aria-label={kind === 'audio' ? 'Microphone' : 'Camera'} disabled={sharing && kind === 'video'} defaultValue="" onChange={e => void switchDevice(kind, e.target.value)}>
            <option value="" disabled>Select device</option>
            {devices.filter(d => d.kind === `${kind}input`).map(d => <option key={d.deviceId} value={d.deviceId}>{d.label || kind}</option>)}
          </select></label>)}
      </div>}
      <p className="text-xs">Media is encrypted in transit. SkillBook does not record calls.</p>
    </div>}
  </Context.Provider>
}
