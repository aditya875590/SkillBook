import { useEffect, useRef, useState } from 'react'
import api from '../services/api'
import { apiErrorMessage, googleLogin } from '../services/auth'

type GoogleId = {
  initialize: (options: { client_id: string; nonce: string; callback: (response: { credential: string }) => void }) => void
  renderButton: (element: HTMLElement, options: Record<string, string>) => void
}
declare global { interface Window { google?: { accounts: { id: GoogleId } } } }
let loader: Promise<void> | undefined
function loadGoogle() {
  if (!loader) loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = () => resolve()
    script.onerror = () => { loader = undefined; script.remove(); reject(new Error('Google sign-in failed to load')) }
    document.head.appendChild(script)
  })
  return loader
}
export function GoogleButton({role='STUDENT',link=false,done,fullWidth=false}: {
  role?: 'STUDENT'|'TUTOR'; link?: boolean; done: () => void; fullWidth?: boolean
}) {
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef({ role, done }); latest.current = {role, done}
  const [error,setError] = useState('')
  const [ready,setReady] = useState(false)
  const [busy,setBusy] = useState(false)
  useEffect(() => {
    let active = true
    async function setup() {
      const {data} = await api.get('/auth/google')
      if (!active) return
      if (!data.data) {
        if (fullWidth) setError('Google sign-in is not configured yet.')
        return
      }
      await loadGoogle()
      const challenge = await api.get('/auth/google/challenge')
      const id = window.google?.accounts.id
      if (!active || !root.current || !id) return
      id.initialize({client_id:data.data,nonce:challenge.data.data,callback:async ({credential}) => {
        setBusy(true); setError('')
        try {
          if (link) await api.post('/account/google',{credential})
          else await googleLogin(credential,latest.current.role)
          if (active) latest.current.done()
        } catch (e) { if (active) setError(apiErrorMessage(e,'Google sign-in failed')) }
        finally { if (active) setBusy(false) }
      }})
      id.renderButton(root.current,{theme:'outline',size:'large',text:'continue_with',
        ...(fullWidth ? {width:String(Math.min(400, root.current.clientWidth)),shape:'rectangular'} : {})})
      setReady(true)
    }
    setup().catch(() => { if(active) setError('Google sign-in is unavailable.') })
    return () => { active=false }
  },[link,fullWidth])
  return <div className={fullWidth ? 'signin-google' : undefined}>
    <div className={fullWidth ? 'signin-google-provider' : 'my-3'} ref={root}/>
    {fullWidth && !ready && <button type="button" className="signin-google-placeholder" disabled>
      <span aria-hidden="true">G</span> {error ? 'Google sign-in unavailable' : 'Loading Google sign-in…'}
    </button>}
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Verifying your Google account…</p>}
  </div>
}
