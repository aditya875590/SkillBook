import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { mockMarketplace, tutors, slot, users } from './fixtures/marketplace'
import { readDiscoveryFilters, discoveryReturn } from '../src/services/discovery'

test('invalid filters normalize and return links stay on discovery', () => {
  expect(readDiscoveryFilters(new URLSearchParams('minRate=-1&maxRate=no&minRating=6&page=-3&sort=invalid'))).toEqual({ q: undefined, skill: undefined, minRate: undefined, maxRate: undefined, minRating: undefined, page: 0, sort: 'rating_desc' })
  expect(readDiscoveryFilters(new URLSearchParams('minRate=1000&maxRate=200')).minRate).toBe(200)
  expect(discoveryReturn('https://evil.example/discover')).toBe('/discover')
  expect(discoveryReturn('/discover?skill=Java')).toBe('/discover?skill=Java')
})

for (const width of [1920, 1440, 1280, 1024, 768, 390, 320]) {
  test(`discovery, sticky filters, and preview fit at ${width}px`, async ({ page }) => {
    await mockMarketplace(page)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.setViewportSize({ width, height: 1000 })
    await page.goto('/discover')
    await expect(page.locator('.tutor-result-card')).toHaveCount(26)
    await expect(page.locator('.discovery-results-heading')).toContainText('26 tutors to explore')
    await page.evaluate(() => document.fonts.ready)
    await page.locator('img.tutor-result-photo').evaluateAll((images: HTMLImageElement[]) => Promise.all(images.map(image => {
      image.loading = 'eager'
      return image.decode()
    })))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if (width > 900) {
      await expect(page.getByRole('complementary', { name: 'Preview of Maya Johnson' })).toBeVisible()
      await page.getByRole('article', { name: 'Daniel Williams, tutor', exact: true }).hover()
      await expect(page.getByRole('complementary', { name: 'Preview of Daniel Williams' })).toBeVisible()
      await page.locator('.discovery-preview').hover()
      await expect(page.locator('.tutor-result-active')).toContainText('Daniel Williams')
      await expect(page.locator('.discovery-preview [role="status"]')).toHaveCount(0)
    }
    await page.evaluate(() => window.scrollTo(0, 650))
    await expect.poll(async () => Math.round((await page.locator('.discovery-sticky-filters').boundingBox())!.y)).toBe(0)
    if (width > 900) {
      const filter = await page.locator('.discovery-sticky-filters').boundingBox()
      const preview = await page.locator('.discovery-preview').boundingBox()
      expect(preview!.y).toBeGreaterThanOrEqual(filter!.height)
    }
    await page.evaluate(() => window.scrollTo(0, 0))
    await mkdir('../docs/screenshots/marketplace', { recursive: true })
    await page.screenshot({ path: `../docs/screenshots/marketplace/discovery-${width}.png`, fullPage: true })
    expect(errors).toEqual([])
  })
}

test('filters affect actual API parameters, survive refresh/history, and return from profile', async ({ page }) => {
  await mockMarketplace(page)
  await page.goto('/discover?skill=Java&minRate=100&maxRate=1500&minRating=4&sort=price_asc')
  await expect(page.locator('.tutor-result-card')).toHaveCount(2)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Explore Java tutors.')
  await page.getByLabel('Maximum hourly price').fill('1100')
  await page.getByLabel('Maximum hourly price').press('Tab')
  await expect(page.locator('.tutor-result-card')).toHaveCount(1)
  await expect(page).toHaveURL(/maxRate=1100/)
  await page.reload()
  await expect(page.getByLabel('Maximum hourly price')).toHaveValue('1100')
  await page.getByLabel('Subject', { exact: true }).selectOption('English')
  await expect(page.locator('.tutor-result-card')).toHaveCount(1)
  await page.goBack()
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('Java')
  const searchUrl = page.url()
  await page.getByRole('link', { name: "View Jordan Lee's profile" }).click()
  await expect(page.getByRole('heading', { name: 'Jordan Lee', exact: true })).toBeVisible()
  await page.getByRole('link', { name: '← Back to all tutors' }).click()
  await expect(page).toHaveURL(searchUrl)
  await page.getByRole('button', { name: /Clear filters/ }).click()
  await expect(page).toHaveURL(/\/discover$/)
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('')
  await page.getByLabel('Search tutors', { exact: true }).fill('Daniel Williams')
  await expect(page.getByLabel('Search tutors', { exact: true })).toHaveValue('Daniel Williams')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page).toHaveURL(/q=Daniel/)
  await expect(page.locator('.tutor-result-card')).toHaveCount(1)
  await expect(page.locator('.tutor-result-card')).toContainText('Daniel')
})

test('mobile filters and explicit preview are keyboard accessible', async ({ page }) => {
  await mockMarketplace(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/discover')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const drawer = await dialog.boundingBox()
  expect(drawer!.width).toBe(390)
  expect(Math.round(drawer!.y + drawer!.height)).toBe(844)
  await mkdir('../docs/screenshots/marketplace', { recursive: true })
  await page.screenshot({ path: '../docs/screenshots/marketplace/filter-drawer-390.png' })
  await dialog.getByLabel('Subject', { exact: true }).selectOption('English')
  await dialog.getByRole('button', { name: 'Show results' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.tutor-result-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Preview tutor' }).click()
  await expect(page.getByRole('dialog', { name: 'Preview Alex Morgan' })).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('button', { name: /Play/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Preview tutor' })).toBeFocused()
})

test('public availability and consultation intent survive authentication', async ({ page }) => {
  await mockMarketplace(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/discover?skill=Mathematics')
  await page.getByRole('button', { name: 'Request consultation', exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Maya Johnson', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Next week' })).toBeEnabled()
  await dialog.locator('.calendar-slots button').first().click()
  await mkdir('../docs/screenshots/marketplace', { recursive: true })
  await page.screenshot({ path: '../docs/screenshots/marketplace/schedule-1440.png' })
  await dialog.getByRole('button', { name: 'Sign in to continue' }).click()
  await expect(page).toHaveURL(/\/login\?returnTo=/)
  const destination = new URL(page.url()).searchParams.get('returnTo')!
  expect(destination).toContain(`slot=${slot.id}`)
  expect(destination).toContain('action=consultation')
  expect(destination).toContain('subject=Mathematics')
  await page.getByLabel('Email', { exact: true }).fill(users.STUDENT.email)
  await page.getByLabel('Password', { exact: true }).fill('Example123!')
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Review booking' })).toBeVisible()
  await expect(page.getByLabel('Consultation purpose')).toBeVisible()
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('Mathematics')
  await page.getByLabel('Consultation purpose').fill('Work on algebra.')
  const request = page.waitForRequest(request => request.method() === 'POST' && new URL(request.url()).pathname === '/bookings')
  await page.getByRole('button', { name: 'Send booking request' }).click()
  expect((await request).postDataJSON()).toMatchObject({ slotId: slot.id, consultation: true, subject: 'Mathematics' })
  await expect(page).toHaveURL(/bookings\?booked=new-booking/)
})

test('saving tutors uses favourites and messaging is limited to accepted contacts', async ({ page }) => {
  await mockMarketplace(page, 'STUDENT')
  await page.goto('/discover')
  await page.getByRole('button', { name: 'Save Maya Johnson', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Unsave Maya Johnson' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.tutor-result-card').first().getByRole('link', { name: 'Open conversation' })).toHaveAttribute('href', `/inbox?to=${tutors[0].userId}`)
  await expect(page.getByRole('article', { name: 'Daniel Williams, tutor', exact: true }).getByRole('link', { name: 'Open conversation' })).toHaveCount(0)
  await expect(page.getByRole('article', { name: 'Daniel Williams, tutor', exact: true }).getByRole('button', { name: 'Request consultation' })).toBeVisible()
  await page.getByRole('button', { name: 'Unsave Maya Johnson' }).click()
  await expect(page.getByRole('button', { name: 'Save Maya Johnson', exact: true })).toHaveAttribute('aria-pressed', 'false')
})

test('introduction videos open on demand and malformed URLs safely fall back', async ({ page }) => {
  await mockMarketplace(page)
  await page.route(`**/tutors/${tutors[0].userId}`, route => route.fulfill({ json: { success: true, data: { ...tutors[0], introVideo: 'https://youtu.be/dQw4w9WgXcQ' } } }))
  await page.route('https://i.ytimg.com/**', route => route.fulfill({ path: 'public/images/home/tutor-small.webp', contentType: 'image/webp' }))
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ contentType: 'text/html', body: '<html><body>Video provider fixture</body></html>' }))
  await page.goto('/discover')
  await page.getByRole('button', { name: "Play Maya Johnson's introduction" }).click()
  const player = page.getByTitle("Maya Johnson's introduction video")
  await expect(player).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0')
  expect(await player.getAttribute('src')).not.toContain('autoplay')
  await page.keyboard.press('Escape')
  await expect(player).toHaveCount(0)
  await page.route(`**/tutors/${tutors[0].userId}`, route => route.fulfill({ json: { success: true, data: { ...tutors[0], introVideo: 'not a url' } } }))
  await page.reload()
  await expect(page.getByText('No playable introduction video is available.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Play Maya/ })).toHaveCount(0)
})

test('empty, error, and invalid query states stay usable', async ({ page }) => {
  await mockMarketplace(page)
  await page.goto('/discover?sort=bad&minRating=NaN&page=-1')
  await expect(page).toHaveURL(/\/discover$/)
  await page.getByLabel('Search tutors', { exact: true }).fill('no-such-tutor')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'A different search could be the start.' })).toBeVisible()
  await page.route(/\/tutors\?/, route => route.fulfill({ status: 503, json: { success: false, error: 'Temporarily unavailable' } }))
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Some live tutors could not be loaded')
  await expect(page.locator('.tutor-result-card')).toHaveCount(20)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('backend pages are combined into one list and old page URLs are normalized', async ({ page }) => {
  await mockMarketplace(page)
  const requested = new Set<number>()
  await page.route(/\/tutors\?/, route => {
    const number = Number(new URL(route.request().url()).searchParams.get('page') || 0)
    requested.add(number)
    return route.fulfill({ json: { success: true, data: {
      content: number === 0 ? tutors.slice(0, 3) : tutors.slice(3), totalElements: 6, totalPages: 2, number, size: 3,
    } } })
  })
  await page.goto('/discover?page=3')
  await expect(page).toHaveURL(/\/discover$/)
  await expect(page.locator('.tutor-result-card')).toHaveCount(26)
  expect([...requested].sort()).toEqual([0, 1])
  await expect(page.getByRole('navigation', { name: 'Pagination' })).toHaveCount(0)
})

test('preview actions remain reachable on a short laptop screen', async ({ page }) => {
  await mockMarketplace(page)
  await page.setViewportSize({ width: 1440, height: 768 })
  await page.goto('/discover')
  await expect(page.locator('.discovery-preview')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 600))
  await page.locator('.discovery-preview').getByRole('button', { name: 'View full schedule' }).click()
  await expect(page.getByRole('dialog', { name: 'Find a time to learn' })).toBeVisible()
})

test('conversation request draft and discovery context survive sign-in', async ({ page }) => {
  await mockMarketplace(page)
  const from = '/discover?skill=Mathematics&maxRate=1000'
  await page.goto(`/tutors/${tutors[0].userId}?from=${encodeURIComponent(from)}`)
  await page.getByRole('button', { name: 'Request a Conversation', exact: true }).click()
  let dialog = page.getByRole('dialog', { name: 'Request a conversation' })
  await dialog.getByLabel('What brings you here?').fill('Help with algebra.')
  await dialog.getByRole('button', { name: 'Submit request' }).click()
  await page.getByLabel('Email', { exact: true }).fill(users.STUDENT.email)
  await page.getByLabel('Password', { exact: true }).fill('Example123!')
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  dialog = page.getByRole('dialog', { name: 'Request a conversation' })
  await expect(dialog.getByLabel('What brings you here?')).toHaveValue('Help with algebra.')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('link', { name: '← Back to all tutors' })).toHaveAttribute('href', from)
})

test('schedule excludes booked and past slots and recovers from an availability failure', async ({ page }) => {
  await mockMarketplace(page)
  let fail = true
  await page.route(`**/tutors/${tutors[0].userId}/availability?**`, route => fail
    ? route.fulfill({ status: 503, json: { success: false } })
    : route.fulfill({ json: { success: true, data: [
      slot, { ...slot, id: 'booked-slot', status: 'BOOKED' },
      { ...slot, id: 'past-slot', startAt: new Date(Date.now() - 3600000).toISOString() },
    ] } }))
  await page.goto('/discover')
  await page.getByRole('button', { name: 'Book a lesson', exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('alert')).toContainText('Availability could not be loaded')
  fail = false
  await dialog.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(dialog.locator('.calendar-slots button')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Next week' }).click()
  await expect(dialog.getByText(/No available times this week/)).toBeVisible()
  await expect(page).toHaveURL(/\/discover$/)
})

test('only tutors see call initiation and pending requests do not open a chat', async ({ browser }) => {
  for (const role of ['STUDENT', 'TUTOR'] as const) {
    const page = await browser.newPage()
    await mockMarketplace(page, role)
    const peer = role === 'TUTOR' ? users.STUDENT.id : tutors[0].userId
    await page.goto(`/inbox?to=${peer}`)
    await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Video call', exact: true })).toHaveCount(role === 'TUTOR' ? 1 : 0)
    await expect(page.getByRole('button', { name: 'Audio call', exact: true })).toHaveCount(role === 'TUTOR' ? 1 : 0)
    await page.goto(`/inbox?tab=requests&to=${peer}`)
    await expect(page.getByRole('button', { name: 'Send message' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Video call', exact: true })).toHaveCount(0)
    await page.close()
  }
})

for (const width of [1920, 1440, 1280, 1024, 768, 390, 320]) {
  test(`existing routes share the design system at ${width}px`, async ({ browser }) => {
    test.setTimeout(120000)
    for (const [role, routes] of [
      [undefined, ['/login', '/register', `/tutors/${tutors[0].userId}`, '/not-a-real-page']],
      ['STUDENT', ['/bookings', '/account', `/inbox?to=${tutors[0].userId}`]],
      ['TUTOR', ['/tutor/setup', '/tutor/availability', `/inbox?tab=requests&to=${users.STUDENT.id}`]],
      ['ADMIN', ['/admin/accounts']],
    ] as const) {
      const page = await browser.newPage({ viewport: { width, height: 1000 } })
      await mockMarketplace(page, role)
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      for (const path of routes) {
        await page.goto(path)
        await expect(page.locator('h1')).toHaveCount(1)
        await page.evaluate(() => document.fonts.ready)
        if (path.includes('/tutors/')) await expect(page.getByRole('heading', { name: tutors[0].name, exact: true })).toBeVisible()
        if (path === '/tutor/availability') await expect(page.getByLabel('Start time')).toBeVisible()
        if (path.startsWith('/inbox?to=')) {
          const send = page.getByRole('button', { name: 'Send message' })
          await expect(send).toBeVisible()
          const box = await send.boundingBox()
          expect(box!.y + box!.height).toBeLessThanOrEqual(1000)
          await expect(page.getByRole('button', { name: 'Video call', exact: true })).toHaveCount(0)
          expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(1000)
        }
        if (path === '/bookings') await expect(page.getByText('Sandbox Mode — No Real Money Will Be Charged')).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(width)
        expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Manrope')
        if ([1440, 390].includes(width)) {
          const name = path.startsWith('/tutors/') ? 'profile' : path.split('?')[0].replaceAll('/', '-') + (role ? `-${role.toLowerCase()}` : '')
          await mkdir('../docs/screenshots/marketplace', { recursive: true })
          await page.screenshot({ path: `../docs/screenshots/marketplace/${name}-${width}.png`, fullPage: true })
        }
      }
      expect(errors).toEqual([])
      await page.close()
    }
  })
}
