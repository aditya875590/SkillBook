import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// Deterministic browser fixtures only. Production always uses the existing API.
export const skills = ['Mathematics', 'English', 'Java', 'Python', 'Web Development', 'Physics', 'Chemistry', 'Data Science', 'Computer Science', 'Communication Skills'].map((name, index) => ({ id: `skill-${index}`, name }))
export const tutors = [
  { name: 'Maya Johnson', bio: 'Let’s make the difficult things click. I teach mathematics through practical examples, patient explanations, and a plan built around your goals.', hourlyRate: 850, experienceYears: 8, rating: 4.9 },
  { name: 'Daniel Williams', bio: 'Build real confidence in Java and problem solving. From your first program to technical interview preparation, we’ll work through it together.', hourlyRate: 1200, experienceYears: 6, rating: 4.8 },
  { name: 'Alex Morgan', bio: 'English lessons for the conversations that matter to you. A welcoming space to practise, ask questions, and find your voice.', hourlyRate: 650, experienceYears: 4, rating: 4.7 },
  { name: 'Sam Taylor', bio: 'Explore the science behind everyday things. Personal lessons, clear explanations, and time for every question.', hourlyRate: 900, experienceYears: 5, rating: 0 },
  { name: 'Jordan Lee', bio: 'Learn to think in code and build something you’re proud of. Practical programming lessons at your pace.', hourlyRate: 1000, experienceYears: 7, rating: 4.6 },
  { name: 'Casey Brown', bio: 'Turn your curiosity into a new skill. A thoughtful, step-by-step approach to data and mathematics.', hourlyRate: 750, experienceYears: 3, rating: 4.5 },
].map((tutor, index) => ({
  ...tutor, id: `profile-${index}`, userId: `11111111-1111-4111-8111-11111111111${index}`,
  skills: index === 1 || index === 4 ? [skills[2], skills[4]] : index === 2 ? [skills[1]] : [skills[0], skills[7]],
  email: `tutor-${index}@example.org`,
}))

export const users = {
  STUDENT: { id: 'student-fixture', name: 'Jamie Parker', email: 'student@example.org', role: 'STUDENT' },
  TUTOR: { id: tutors[0].userId, name: tutors[0].name, email: 'tutor@example.org', role: 'TUTOR' },
  ADMIN: { id: 'admin-fixture', name: 'Alex Admin', email: 'admin@example.org', role: 'ADMIN' },
}
export const slot = (() => {
  const start = new Date(); start.setDate(start.getDate() + 1); start.setHours(14, 0, 0, 0)
  return { id: 'slot-fixture', startAt: start.toISOString(), endAt: new Date(start.getTime() + 3600000).toISOString(), status: 'AVAILABLE', source: 'ONE_OFF' }
})()
export const requestItem = {
  request: { id: 'request-fixture', studentId: users.STUDENT.id, tutorId: tutors[0].userId, subject: 'Mathematics', reason: 'Build confidence with algebra', introduction: 'Looking forward to learning.', kind: 'CONSULTATION', state: 'PENDING', seen: false, video: true, createdAt: new Date().toISOString(), expiresAt: slot.startAt },
  studentName: users.STUDENT.name, tutorName: tutors[0].name, startAt: slot.startAt, endAt: slot.endAt, amount: 850, currency: 'INR',
}
export const booking = {
  id: 'booking-fixture', status: 'CONFIRMED', paymentRequired: true, slot, amount: 850, currency: 'INR',
  student: users.STUDENT, tutor: { id: tutors[0].userId, name: tutors[0].name },
  message: 'Practise algebra and prepare for my exam.', cancellationFee: null, refundAmount: null,
  payment: { id: 'payment-fixture', status: 'PAID', amount: 850, currency: 'INR', provider: 'STRIPE', refundAmount: 0 },
}

export async function mockMarketplace(page: Page, role?: keyof typeof users) {
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({
    contentType: 'text/html', body: '<html><body>Lesson player fixture</body></html>',
  }))
  if (role) await page.addInitScript(user => localStorage.setItem('currentUser', JSON.stringify(user)), users[role])
  await page.routeWebSocket('**/live/events', socket => socket.onMessage(message => {
    if (String(message).includes('ping')) socket.send('{"type":"pong"}')
  }))
  const portraits = await Promise.all(['tutor-small', 'teacher', 'mentor', 'learner'].map(name => readFile(`public/images/home/${name}.webp`)))
  const saved = new Set<string>()
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace(/^\/api/, '')
    if (path.startsWith('/people/') && path.endsWith('/photo')) {
      const index = tutors.findIndex(tutor => path.includes(tutor.userId))
      return route.fulfill({ contentType: 'image/webp', body: portraits[Math.max(0, index) % portraits.length] })
    }
    if (!['xhr', 'fetch'].includes(request.resourceType())) return route.continue()
    const ok = (data: unknown) => route.fulfill({ json: { success: true, data } })
    if (path === '/skills') return ok(skills)
    if (path === '/tutors') {
      let rows = [...tutors]
      const subject = url.searchParams.get('skill'), q = url.searchParams.get('q')?.toLowerCase()
      if (subject) rows = rows.filter(tutor => tutor.skills.some(skill => skill.name === subject))
      if (q) rows = rows.filter(tutor => `${tutor.name} ${tutor.bio}`.toLowerCase().includes(q))
      if (url.searchParams.has('minRate')) rows = rows.filter(tutor => tutor.hourlyRate >= Number(url.searchParams.get('minRate')))
      if (url.searchParams.has('maxRate')) rows = rows.filter(tutor => tutor.hourlyRate <= Number(url.searchParams.get('maxRate')))
      if (url.searchParams.has('minRating')) rows = rows.filter(tutor => tutor.rating >= Number(url.searchParams.get('minRating')))
      const sort = url.searchParams.get('sort')
      rows.sort((a, b) => sort === 'price_asc' ? a.hourlyRate - b.hourlyRate : sort === 'price_desc' ? b.hourlyRate - a.hourlyRate : sort === 'name_asc' ? a.name.localeCompare(b.name) : b.rating - a.rating)
      const number = Number(url.searchParams.get('page') || 0), size = Number(url.searchParams.get('size') || 6)
      return ok({ content: rows.slice(number * size, (number + 1) * size), totalElements: rows.length, totalPages: Math.ceil(rows.length / size), number, size })
    }
    if (path === '/tutors/profile') return ok(tutors[0])
    if (/^\/tutors\/[^/]+$/.test(path)) return ok(tutors.find(tutor => path.includes(tutor.userId)) ?? tutors[0])
    if (path.endsWith('/availability')) return ok([slot])
    if (path.endsWith('/availability/rules')) return ok([{ id: 'rule-fixture', dayOfWeek: 1, startTime: '09:00', endTime: '10:00', timezone: 'UTC', active: true }])
    if (path.endsWith('/reviews')) return ok([{ stars: 5, comment: 'Patient explanations and a clear plan for each lesson.' }, { stars: 4, comment: 'Helpful examples and time for questions.' }])
    if (path === '/favourites') return ok([...saved].map(id => ({ tutorId: id, name: tutors.find(tutor => tutor.userId === id)?.name })))
    if (path.startsWith('/favourites/')) { if (request.method() === 'PUT') saved.add(path.split('/').pop()!); else saved.delete(path.split('/').pop()!); return ok(null) }
    if (path === '/notifications/unread-count') return ok({ count: 1 })
    if (path === '/notifications') return ok([{ id: 'notification-fixture', message: 'Your lesson is confirmed. See you soon!', read: false, createdAt: new Date().toISOString() }])
    if (path.includes('/notifications/')) return ok({})
    if (path === '/requests') return ok([requestItem])
    if (path === '/inbox') return ok([{ id: role === 'TUTOR' ? users.STUDENT.id : tutors[0].userId, name: role === 'TUTOR' ? users.STUDENT.name : tutors[0].name, preview: 'Looking forward to our next lesson.', unread: 0, online: true }])
    if (path.endsWith('/presence')) return ok(true)
    if (/^\/inbox\/[^/]+$/.test(path)) return ok([
      { id: 'message-1', senderId: tutors[0].userId, body: 'Hi Jamie! What would you like to focus on in our next lesson?', createdAt: new Date().toISOString() },
      { id: 'message-2', senderId: users.STUDENT.id, body: 'I’d love to get more comfortable with algebra. Could we work through a few examples?', createdAt: new Date().toISOString() },
    ])
    if (path.startsWith('/inbox/') || path === '/calls') return ok([])
    if (path === '/bookings/settings') return ok({ paymentsEnabled: true, sandbox: true })
    if (path === '/payment/settings') return ok({ mode: 'sandbox', mockEnabled: false })
    if (path === '/bookings') return ok(request.method() === 'POST' ? { id: 'new-booking', status: 'PENDING_APPROVAL' } : [booking, { ...booking, id: 'pending-booking', status: 'PENDING_APPROVAL', payment: null }])
    if (path === '/students/profile') return ok({ bio: 'Curious about mathematics and technology.', educationLevel: 'University' })
    if (path === '/students/profile/skills') return ok([skills[0]])
    if (path === '/students/matches') return ok([{ id: tutors[0].userId, name: tutors[0].name, matched: 1, wanted: 1 }])
    if (path === '/admin/accounts') return ok({ content: [{ ...users.STUDENT, active: true }, { ...users.TUTOR, active: true }], totalPages: 1, totalElements: 2, number: 0 })
    if (path === '/auth/me') return ok(role ? users[role] : users.STUDENT)
    if (path === '/auth/login') return ok({ user: users.STUDENT, token: '', tokenType: 'cookie', expiresIn: 3600 })
    return ok(null)
  })
}
