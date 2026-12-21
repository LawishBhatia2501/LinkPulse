import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
for (const width of [1440, 820, 390]) {
  test('guest shortening and responsive layout at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page.getByLabel('Destination URL').fill('https://example.org/')
    await page.getByRole('button', { name: 'Shorten URL' }).click()
    await expect(page.locator('.result img')).toBeVisible()
    await expect(page.locator('.result a')).toHaveAttribute('href', /\/r\/[0-9A-Za-z]{7}$/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.getByText('Shorten another URL').click()
    await expect(page.getByLabel('Destination URL')).toHaveValue('')
  })
}
test('registration, create, redirect, analytics, QR, edit and delete', async ({ page, request }) => {
  const id = randomUUID().slice(0, 8)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/register')
  await page.locator('input[name=name]').fill('Tester')
  await page.locator('input[name=email]').fill(id + '@example.org')
  await page.locator('input[name=password]').fill(randomUUID())
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('No clicks in this period')).toBeVisible()
  await page.getByRole('link', { name: 'Create link', exact: true }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Destination URL').fill('https://example.org/launch')
  await form.getByLabel('Custom alias').fill(id)
  await form.getByRole('button', { name: 'Create link' }).click()
  await expect(page.locator('.linkName a')).toHaveText('/r/' + id)
  const response = await request.get('/r/' + id, { maxRedirects: 0 })
  expect(response.headers().location).toBe('https://example.org/launch')
  await page.locator('.actions [title=Analytics]').click()
  await expect(page.getByText(/1 lifetime clicks/)).toBeVisible()
  await expect(page.locator('.recharts-wrapper').first()).toBeVisible()
  const csv = page.waitForEvent('download')
  await page.getByText('Export CSV').click()
  expect((await csv).suggestedFilename()).toContain('.csv')
  await page.goto('/app/qr?code=' + id)
  await expect(page.getByText('Scan verified')).toBeVisible()
  for (const format of ['PNG', 'SVG']) {
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: format, exact: true }).click()
    expect((await download).suggestedFilename()).toBe('linkpulse.' + format.toLowerCase())
  }
  for (const width of [820, 390]) {
    await page.setViewportSize({ width, height: 860 })
    for (const route of [
      'qr',
      'links',
      'analytics',
      'campaigns',
      'utm',
      'security',
      'api',
      'activity',
      'profile',
    ]) {
      await page.goto('/app/' + route)
      await page.locator('.content h1').waitFor()
      await expect(page.locator('.skeleton')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(
        width,
      )
    }
  }
  await page.goto('/app/links')
  await page.getByTitle('Edit link').click()
  await form.getByLabel('Destination URL').fill('https://example.org/new')
  await form.getByText('Save changes').click()
  await expect(page.getByText('https://example.org/new')).toBeVisible()
  await page.getByTitle('Delete link').click()
  await form.getByText('Confirm deletion').click()
  await expect(page.getByText('No links found')).toBeVisible()
  expect(errors).toEqual([])
})
