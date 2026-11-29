import type { ReactNode } from 'react'
import { Brand } from './Brand'

export function AuthLayout({ children, variant = 'signin' }: { children: ReactNode; variant?: 'signin' | 'register' }) {
    return <div className="signin-page">
      <main className="signin-card">
        <aside className="signin-art" aria-label="A little curiosity. A whole new chapter.">
          <div className="signin-art-frame">
            <p className="signin-art-label"><span aria-hidden="true">✳</span> THE SKILLBOOK NOTEBOOK</p>
            <div className="signin-art-copy">
              <p className="signin-kicker">KEEP TURNING THE PAGE</p>
              <h2>A little curiosity. <br />A whole new <br /><em>chapter.</em></h2>
              <p>Connect with inspiring tutors.<br />Make room for what you could become.</p>
            </div>
            <p className="signin-art-footer">Your next chapter starts here. <span aria-hidden="true">↗</span></p>
          </div>
        </aside>
        <section className="signin-panel" aria-labelledby={variant === 'register' ? 'register-heading' : 'signin-heading'}>
          <Brand />
          <div className="signin-form-content">{children}</div>
          <p className="signin-footer">A little learning. A world of possibility.</p>
        </section>
      </main>
    </div>
}
export default AuthLayout
