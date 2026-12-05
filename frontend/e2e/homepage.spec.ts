import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

// UI-contract tests use deterministic API fixtures; no database or user accounts
// are created. Real booking/communication journeys live in the existing suites.
const subjectNames = [
  'Mathematics', 'English', 'Computer Science', 'Java Programming', 'Python Programming',
  'Web Development', 'Physics', 'Chemistry', 'Data Science', 'Data Structures and Algorithms',
  'Communication Skills', 'Artificial Intelligence',
]
const skills = subjectNames.map((name, index) => ({ id: `skill-${index}`, name }))
const tutor = {
  id: 'profile-example', userId: '11111111-1111-4111-8111-111111111111',
  name: 'Example Tutor', bio: 'Personal mathematics lessons.', experienceYears: 5,
  hourlyRate: 500, rating: 4.5, skills: [skills[0]], email: 'example@example.org',
}

async function mockPublicApi(page: Page) {
  await page.route('**/skills', route => route.fulfill({ json: { success: true, data: skills } }))
  await page.route(/\/tutors(\?.*)?$/, route => route.fulfill({
    json: { success: true, data: { content: [tutor], totalElements: 1, totalPages: 1, number: 0, size: 6 } },
  }))
  await page.route(`**/tutors/${tutor.userId}`, route => route.fulfill({ json: { success: true, data: tutor } }))
  await page.route(/\/availability(\?.*)?$/, route => route.fulfill({ json: { success: true, data: [] } }))
  await page.route('**/reviews', route => route.fulfill({ json: { success: true, data: [] } }))
  await page.route('**/people/*/photo*', route => route.fulfill({ status: 204 }))
}

test.beforeEach(async ({ page }) => {
  await mockPublicApi(page)
})

for (const width of [1920, 1440, 1280, 1024, 768, 390, 320]) {
  test(`homepage renders without overflow or broken images at ${width}px`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 })
    await page.goto('/')
    await expect(page.locator('.home-subject-card')).toHaveCount(9)
    await page.evaluate(async () => {
      await document.fonts.ready
      for (const image of document.images) {
        image.loading = 'eager'
        await image.decode()
      }
    })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    const overflow = await page.locator('.home-page').evaluate(element =>
      [...element.querySelectorAll('*')].filter(node => {
        if (node.classList.contains('skip-link')) return false
        const box = node.getBoundingClientRect()
        return box.width > 0 && (box.right > innerWidth + 1 || box.left < -1)
      }).map(node => node.className),
    )
    expect(overflow).toEqual([])
    const heading = await page.locator('.home-hero h1').boundingBox()
    const button = await page.locator('.home-hero .home-button').boundingBox()
    expect(heading!.y + heading!.height).toBeLessThan(button!.y)
    expect(button!.height).toBeGreaterThanOrEqual(44)
    expect(errors).toEqual([])
    await mkdir('../docs/screenshots/homepage', { recursive: true })
    await page.screenshot({ path: `../docs/screenshots/homepage/home-${width}.png`, fullPage: true })
    if (width === 1440 || width === 390) {
      await page.screenshot({ path: `../docs/screenshots/homepage/first-screen-${width}.png` })
    }
  })
}

test('subject selection reaches public search and survives reload and history', async ({ page }) => {
  await page.goto('/')
  await page.locator('.home-hero .home-button').click()
  await expect(page).toHaveURL(/\/discover$/)
  await expect(page.getByRole('heading', { name: 'Find your perfect tutor.' })).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: 'Show more subjects' }).click()
  await expect(page.locator('.home-subject-card')).toHaveCount(12)
  await expect(page.locator('.home-subject-card').nth(9)).toBeFocused()
  const filteredSearch = page.waitForRequest(request => {
    const url = new URL(request.url())
    return url.pathname.endsWith('/tutors') && url.searchParams.get('skill') === 'Mathematics'
  })
  await page.locator('.home-subject-card').filter({ hasText: 'Mathematics' }).click()
  await filteredSearch
  await expect(page).toHaveURL(/\/discover\?skill=Mathematics$/)
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('Mathematics')
  await page.reload()
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('Mathematics')
  await page.getByLabel('Subject', { exact: true }).selectOption('English')
  await expect(page).toHaveURL(/skill=English/)
  await page.goBack()
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('Mathematics')
  await page.goForward()
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('English')
  await page.getByLabel('Subject', { exact: true }).selectOption('')
  await expect(page).toHaveURL(/\/discover$/)
  await page.getByRole('link', { name: "View Example Tutor's profile", exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/tutors/${tutor.userId}\\?from=`))
  await expect(page.getByRole('heading', { name: 'Example Tutor', exact: true })).toBeVisible()
})

test('unavailable subject API keeps browsing usable without invented statistics', async ({ page }) => {
  await page.route('**/skills', route => route.fulfill({ status: 503, json: { success: false, error: 'Unavailable' } }))
  await page.goto('/')
  await expect(page.getByText('Explore these subject ideas. Tutor availability appears in search.')).toBeVisible()
  await page.locator('.home-subject-card').filter({ hasText: 'Python Programming' }).click()
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('Python Programming')
  await expect(page).toHaveURL(/\/discover\?skill=Python\+Programming$/)
})

test('mobile navigation, FAQ anchors, keyboard controls, and back-to-top work', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused()
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Explore subjects' }).click()
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toHaveCount(0)
  await expect(page).toHaveURL(/#subjects$/)
  await page.getByRole('link', { name: 'Messaging & calls', exact: true }).click()
  await expect(page.locator('#faq-messaging')).toHaveAttribute('open', '')
  await expect(page.locator('#faq-messaging')).toContainText('after the tutor accepts')
  await page.locator('#faq-messaging summary').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#faq-messaging')).not.toHaveAttribute('open', '')
  await page.getByRole('link', { name: 'Back to top' }).click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('tutor recruitment uses the existing role-selected registration flow', async ({ page }) => {
  await page.goto('/')
  await page.locator('.home-recruit .home-button').click()
  await expect(page).toHaveURL(/\/register\?role=tutor&returnTo=%2Ftutor%2Fsetup$/)
  await expect(page.getByRole('button', { name: 'Tutor', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'Create Account' })).toBeVisible()
})

for (const role of ['STUDENT', 'TUTOR', 'ADMIN']) {
  test(`${role.toLowerCase()} can visit the homepage with appropriate account navigation`, async ({ page }) => {
    const user = { id: 'user-example', name: 'Alex Example', email: 'alex@example.org', role }
    await page.addInitScript(value => localStorage.setItem('currentUser', JSON.stringify(value)), user)
    await page.routeWebSocket('**/live/events', socket => {
      socket.onMessage(message => { if (String(message).includes('ping')) socket.send('{"type":"pong"}') })
    })
    await page.route('**/calls', route => route.fulfill({ json: { success: true, data: [] } }))
    await page.route('**/requests', route => route.fulfill({ json: { success: true, data: [] } }))
    await page.route('**/notifications/unread-count', route => route.fulfill({ json: { success: true, data: { count: 0 } } }))
    await page.route('**/notifications', route => route.fulfill({ json: { success: true, data: [] } }))
    await page.goto('/')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Master new')
    await expect(page.getByRole('link', { name: 'Log in', exact: true })).toHaveCount(0)
    const dashboard = role === 'TUTOR' ? '/tutor/setup' : role === 'ADMIN' ? '/admin/accounts' : '/bookings'
    await page.getByRole('button', { name: 'Open account menu' }).click()
    await expect(page.getByRole('navigation', { name: 'Account navigation' }).getByRole('link', { name: 'Dashboard', exact: true })).toHaveAttribute('href', dashboard)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Notifications', exact: true }).click()
    await expect(page.getByText('No notifications yet')).toBeVisible()
    if (role === 'TUTOR') {
      await expect(page.locator('.home-recruit .home-button')).toHaveAttribute('href', '/tutor/setup')
    } else {
      await page.locator('.home-recruit .home-button').click()
      await expect(page.locator('#faq-tutors')).toHaveAttribute('open', '')
    }
  })
}

test('all homepage links resolve to implemented routes or existing section anchors', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.home-subject-card')).toHaveCount(9)
  const links = await page.locator('.home-page a').evaluateAll(nodes => nodes.map(node => (node as HTMLAnchorElement).href))
  expect(links.length).toBeGreaterThan(30)
  const existingRoutes = new Set(['/', '/discover', '/register', '/login', '/account', '/bookings', '/tutor/setup', '/tutor/availability'])
  for (const href of links) {
    const url = new URL(href)
    expect(existingRoutes.has(url.pathname), `Unimplemented destination: ${href}`).toBe(true)
    if (url.hash) expect(await page.locator(url.hash).count(), `Missing section: ${href}`).toBe(1)
  }
})
