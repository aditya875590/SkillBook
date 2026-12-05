import { Link } from 'react-router-dom'
import { getStoredUser } from '../../services/auth'
import { HomeIcon } from './HomeIcon'
import { tutorDestination } from './HomeNavigation'

const imagePath = '/images/home/'

function CallControls() {
  return <div className="home-call-controls" aria-hidden="true">
    <span><HomeIcon name="mic" /></span><span><HomeIcon name="video" /></span><span className="home-end-call"><HomeIcon name="phone" /></span>
  </div>
}

function HeroLearningVisual() {
  return <figure className="home-learning-visual" aria-label="Illustration of a one-to-one online lesson">
    <div className="home-learner-frame">
      {/* React 18 forwards the native lowercase attribute without a DOM warning. */}
      <img src={`${imagePath}learner.webp`} alt="A smiling learner at her laptop" width="740" height="666" {...{ fetchpriority: 'high' }} />
      <span className="home-video-label">Your next chapter starts here.</span>
      <CallControls />
    </div>
    <div className="home-tutor-frame">
      <img src={`${imagePath}tutor-small.webp`} alt="A friendly tutor teaching from her desk" width="360" height="360" />
      <span><span className="home-live-dot" /> Your tutor</span>
    </div>
    <div className="home-progress-card">
      <div className="home-mini-heading"><HomeIcon name="spark" /><span>Learning progress</span></div>
      <strong>A little better.<br />Every lesson.</strong>
      <div className="home-progress-bars" aria-hidden="true">{[28, 39, 32, 53, 65, 80, 100].map((height, i) => <span key={i} style={{ height: `${height}%` }} />)}</div>
      <span className="home-demo-label">Illustrative progress</span>
    </div>
    <div className="home-insight-card">
      <span className="home-insight-check"><HomeIcon name="check" /></span>
      <div><strong>That “I get it” feeling.</strong><span>One lesson closer to your goal.</span></div>
    </div>
    <figcaption>Example learning experience · illustrative visuals</figcaption>
  </figure>
}

export function HeroSection() {
  return <section className="home-hero" aria-labelledby="hero-heading">
    <div className="home-container home-hero-grid">
      <div className="home-hero-copy">
        <p className="home-hero-statement"><HomeIcon name="spark" /> Great learning starts with the right tutor.</p>
        <h1 id="hero-heading">Master new<br />skills with the<br />right tutor.</h1>
        <p className="home-hero-intro">Master new skills with someone who gets you.<br className="home-desktop-break" /> Personal lessons. Real connection. Your next step.</p>
        <Link className="home-button" to="/discover">Find your tutor <HomeIcon name="arrow" /></Link>
        <p className="home-hero-note">Your goals. Your pace. Your possibility.</p>
      </div>
      <HeroLearningVisual />
    </div>
  </section>
}

export function LearningBenefits() {
  return <section className="home-container home-benefits home-section" id="our-approach" aria-labelledby="benefits-heading">
    <figure className="home-benefit-photo">
      <img src={`${imagePath}online-lesson.webp`} alt="A student taking notes while her online tutor explains a lesson" width="1000" height="667" loading="lazy" />
      <figcaption><HomeIcon name="chat" /><span>More connection.<br /><strong>More “now I understand.”</strong></span></figcaption>
    </figure>
    <div className="home-benefit-copy">
      <p className="home-kicker">Learning, made personal</p>
      <h2 id="benefits-heading">The right tutor.<br />A whole new<br />way forward.</h2>
      <p>Get past the tricky part. Ask that extra question. With one-to-one support, there’s room to learn your way.</p>
      <ul className="home-check-list">
        <li><HomeIcon name="check" /> Personal attention, focused on your goals</li>
        <li><HomeIcon name="check" /> Lesson times that fit your life</li>
        <li><HomeIcon name="check" /> Messages and online sessions, in one place</li>
      </ul>
      <Link className="home-text-link" to="/discover">Find your learning partner <HomeIcon name="arrow" /></Link>
    </div>
  </section>
}

function TutorProfilesVisual() {
  return <div className="home-profile-composition">
    {[
      ['mentor.webp', 'Alex', 'English', 'Conversation & confidence'],
      ['teacher.webp', 'Daniel', 'Mathematics', 'Make the complex click'],
      ['tutor-small.webp', 'Maya', 'Mathematics', 'A fresh way to understand'],
    ].map(([image, name, subject, description], index) => <div className={`home-sample-profile home-sample-profile-${index + 1}`} key={name}>
      <img src={`${imagePath}${image}`} alt="" width="64" height="72" loading="lazy" />
      <div><strong>{name}</strong><span>{subject} tutor</span><small>{description}</small></div>
      <HomeIcon name="chevron" />
    </div>)}
    <span className="home-visual-caption">Illustrative tutor profiles</span>
  </div>
}

function LessonVisual() {
  return <div className="home-lesson-composition">
    <div className="home-lesson-main">
      <img src={`${imagePath}tutor-small.webp`} alt="A tutor smiling during an example online session" width="360" height="360" loading="lazy" />
      <span className="home-lesson-tag">A lesson, just for you.</span>
      <CallControls />
    </div>
    <img className="home-lesson-inset" src={`${imagePath}learner.webp`} alt="Learner in the smaller video-call window" width="740" height="666" loading="lazy" />
    <span className="home-visual-caption">Example online session</span>
  </div>
}

function ProgressVisual() {
  return <div className="home-week-composition">
    <img className="home-study-photo" src={`${imagePath}studying.webp`} alt="A learner practising with books and a laptop at home" width="700" height="467" loading="lazy" />
    <img className="home-progress-photo" src={`${imagePath}online-lesson.webp`} alt="A student and tutor connecting through an online lesson" width="1000" height="667" loading="lazy" />
    <div className="home-practice-note"><HomeIcon name="check" /><span>Small steps.<br /><strong>Stronger skills.</strong></span></div>
  </div>
}

export function HowItWorks() {
  const steps = [
    { title: 'Find your tutor.', description: 'Explore subjects, compare experience, and find someone who fits your goals and the way you learn.', visual: <TutorProfilesVisual /> },
    { title: 'Start learning.', description: 'Request a consultation or book a lesson. Once your tutor accepts, message them and join your online session.', visual: <LessonVisual /> },
    { title: 'Make progress every week.', description: 'Build your confidence with personal guidance, consistent practice, and someone in your corner.', visual: <ProgressVisual /> },
  ]
  return <section className="home-container home-how home-section" id="how-it-works" aria-labelledby="how-heading">
    <p className="home-kicker">From “I wish” to “I can”</p>
    <h2 id="how-heading">How SkillBook works:</h2>
    <div className="home-step-grid">
      {steps.map((step, index) => <article className={`home-step home-step-${index + 1}`} key={step.title}>
        <div className="home-step-copy">
          <span className="home-step-number">{index + 1}</span>
          <h3>{step.title}</h3>
          <p>{step.description}</p>
        </div>
        {step.visual}
      </article>)}
    </div>
    <div className="home-how-action"><Link className="home-button" to="/discover">Find your tutor <HomeIcon name="arrow" /></Link><span>Your next chapter is one lesson away.</span></div>
  </section>
}

export function BecomeTutorSection() {
  const user = getStoredUser()
  const label = user?.role === 'TUTOR' ? 'Go to your tutor studio' : 'Become a tutor'
  return <section className="home-container home-recruit-section home-section" id="become-a-tutor" aria-labelledby="tutor-heading">
    <div className="home-recruit">
      <div className="home-recruit-photo">
        <img src={`${imagePath}tutor.webp`} alt="A smiling teacher ready to share her knowledge from her laptop" width="900" height="1073" loading="lazy" />
        <span className="home-recruit-caption">Your knowledge.<br />Someone else’s breakthrough.</span>
      </div>
      <div className="home-recruit-copy">
        <p className="home-kicker">Make a difference. Make it yours.</p>
        <h2 id="tutor-heading">Become<br />a tutor.</h2>
        <p>Share what you know. Help someone go further. Build your teaching business on your own schedule.</p>
        <ul className="home-check-list">
          <li><HomeIcon name="check" /> Connect with new students</li>
          <li><HomeIcon name="check" /> Set your own hourly rate</li>
          <li><HomeIcon name="check" /> Make time for what matters</li>
        </ul>
        <Link className="home-button" to={tutorDestination(user)}>{label}<HomeIcon name="arrow" /></Link>
        <a className="home-underlined" href="#faq-tutors">How our platform works</a>
      </div>
    </div>
  </section>
}

export function FAQSection() {
  const questions = [
    { id: 'faq-browsing', question: 'Can I explore tutors without registering?', answer: <>Absolutely. Browse <Link to="/discover">tutors and their public profiles</Link>, compare subjects, experience, and hourly rates without an account. Sign in when you’re ready to request a conversation, consultation, or lesson.</> },
    { id: 'faq-consultations', question: 'How do I book a lesson or consultation?', answer: <>Open a tutor’s profile and choose Book a Lesson or Schedule a Consultation. Sign in, choose an available slot, and send your request. Your tutor needs to accept it before it is confirmed or, for a paid session, ready for payment. You can track its status in <Link to="/bookings">My Bookings</Link>.</> },
    { id: 'faq-messaging', question: 'When can I message my tutor?', answer: <>Request a conversation, consultation, or lesson from your tutor’s profile. Messaging becomes available after the tutor accepts your request. A pending request does not unlock chat. Once approved, you’ll find the conversation in your inbox.</> },
    { id: 'faq-calls', question: 'How do online lessons work?', answer: <>After your request is accepted, connect through SkillBook’s messaging and in-app audio or video calls. Only tutors can initiate calls; students can receive, accept, decline, and end them. Allow microphone and camera access when you’re ready for your session.</> },
    { id: 'faq-tutors', question: 'How can I become a tutor?', answer: <>Create a user account, then <Link to="/become-teacher">apply to become a teacher</Link> with your subjects, experience, qualifications, and hourly rate. An administrator reviews your application. Once approved, your account becomes a teacher account and you can publish availability. Already a teacher? <Link to="/tutor/setup">Open your tutor studio</Link>.</> },
    { id: 'faq-payments', question: 'How do payments work?', answer: <>Tutors set their hourly rates, which you can see on their profiles. For paid sessions, checkout becomes available after your tutor approves the booking. Complete the payment step in My Bookings to confirm your session. Available payment methods depend on the configured payment provider.</> },
  ]

  return <section className="home-container home-faq home-section" id="faq" aria-labelledby="faq-heading">
    <div><p className="home-kicker">A little clarity</p><h2 id="faq-heading">Good questions.<br />Clear answers.</h2><p>Everything you need to take the first step.</p></div>
    <div className="home-faq-list">{questions.map(item => <details key={item.id} id={item.id}>
      <summary>{item.question}<span className="home-faq-plus" aria-hidden="true" /></summary>
      <div className="home-faq-answer">{item.answer}</div>
    </details>)}</div>
  </section>
}
