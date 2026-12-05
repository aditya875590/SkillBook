import { expect, test } from '@playwright/test'
import { demoTutors } from '../src/services/demoTutors'
import { createHash } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { mockMarketplace } from './fixtures/marketplace'

test.beforeEach(async ({ page }) => {
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({
    contentType: 'text/html', body: '<html><body style="background:#121117;color:white;font:16px sans-serif;padding:24px">Demo lesson player — browser test fixture</body></html>',
  }))
})

test('all 20 teachers and distinct local photos appear directly in discovery without pagination', async ({ page }) => {
  await page.route('**/*', route => {
    const request = route.request()
    if (['fetch', 'xhr'].includes(request.resourceType()) && !request.url().includes('youtube')) {
      return route.abort()
    }
    return route.fallback()
  })
  await page.goto('/discover?page=3')
  await expect(page).toHaveURL(/\/discover$/)
  await expect(page.locator('.tutor-result-card')).toHaveCount(20)
  await expect(page.getByRole('navigation', { name: 'Pagination' })).toHaveCount(0)
  const photos = await page.locator('img.tutor-result-photo').evaluateAll(async (images: HTMLImageElement[]) => {
    await Promise.all(images.map(image => { image.loading = 'eager'; return image.decode() }))
    return images.map(image => image.getAttribute('src'))
  })
  expect(new Set(photos).size).toBe(20)
  const hashes = await Promise.all(demoTutors.map(async tutor =>
    createHash('sha256').update(await readFile(`public${tutor.photoUrl}`)).digest('hex')))
  expect(new Set(hashes).size).toBe(20)
  expect(new Set(demoTutors.map(tutor => tutor.userId)).size).toBe(20)
  await expect(page.getByRole('button', { name: 'Book a lesson', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Save .*Johnson/ })).toHaveCount(0)
  await mkdir('../docs/screenshots/demo', { recursive: true })
  await page.screenshot({ path: '../docs/screenshots/demo/continuous-teachers.png' })
})

test('right-side demo video changes with the teacher and profile return preserves filters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await mockMarketplace(page)
  await page.goto('/discover?sort=name_asc')
  await expect(page.locator('.tutor-result-card')).toHaveCount(26)
  const second = page.locator('.tutor-result-card').filter({ has: page.locator('.demo-profile-label') }).nth(1)
  const name = await second.locator('h2').innerText()
  await second.getByRole('button', { name: 'Watch demo video' }).click()
  const preview = page.locator('.discovery-preview')
  await expect(preview).toHaveAttribute('aria-label', `Preview of ${name}`)
  await expect(preview.locator('iframe')).toHaveAttribute('title', `Demo lesson for ${name}`)
  await expect(preview.locator('iframe')).toHaveAttribute('src', /youtube-nocookie.com\/embed\//)
  expect(await preview.locator('iframe').getAttribute('src')).not.toContain('autoplay')
  await preview.getByRole('link', { name: 'View tutor profile', exact: true }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  await expect(page.getByText('This fictional profile', { exact: false })).toBeVisible()
  await page.getByRole('link', { name: '← Back to all tutors' }).click()
  await expect(page).toHaveURL(/\/discover\?sort=name_asc$/)
  await page.getByLabel('Subject', { exact: true }).selectOption('Python')
  await expect(page.locator('.discovery-results-heading')).toContainText('5 Python tutors')
  await page.reload()
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue('Python')
  await expect(page.locator('.tutor-result-card')).toHaveCount(5)
})

test('demo video opens on mobile without overflow and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockMarketplace(page)
  await page.goto('/demo/tutors')
  await expect(page).toHaveURL(/\/discover$/)
  await page.getByRole('button', { name: 'Watch demo video' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('iframe')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Watch demo video' }).first()).toBeFocused()
})
