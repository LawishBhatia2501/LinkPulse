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
test('campaign, UTM, password gate, single-column CSV, palette and account deletion', async ({
  page: p,
}) => {
  const id = randomUUID().slice(0, 8),
    pwd = randomUUID()
  const label = (n: string) => p.getByLabel(n, { exact: true }),
    btn = (n: string) => p.getByRole('button', { name: n, exact: true }),
    text = (n: string) => p.getByText(n, { exact: true })
  await p.goto('/register')
  await p.locator('[name=name]').fill('Test')
  await p.locator('[name=email]').fill(id + '@example.org')
  await p.locator('[name=password]').fill(pwd)
  await btn('Create account').click()
  await p.waitForURL('**/app')
  await p.goto('/app/campaigns')
  await label('Campaign name').fill('Sales')
  await btn('Create campaign').click()
  await text('Sales').waitFor()
  await p.goto('/app/utm')
  await label('Destination URL').fill('https://example.org/')
  await label('Source').fill('email')
  await text('Shorten URL').click()
  const dialog = p.getByRole('dialog')
  await dialog.locator('select').selectOption({ label: 'Sales' })
  await label('Custom alias').fill(id)
  await dialog.locator('[name=password]').fill(pwd)
  await dialog.getByRole('button', { name: 'Create link' }).click()
  await expect(p.locator('.linkName p').first()).toHaveText('https://example.org/?utm_source=email')
  await p.goto('/r/' + id)
  await label('Link password').fill(pwd)
  await p.route('https://example.org/**', (r) => r.fulfill({ body: 'OK' }))
  await btn('Continue').click()
  await p.waitForURL('https://example.org/**')
  await p.goto('/app/links')
  await btn('Import CSV').click()
  await p.locator('[type=file]').setInputFiles({
    name: 'data.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('url\nhttps://example.org/post\nhttps://example.org/item'),
  })
  await text('2 links created').waitFor()
  await p.keyboard.press('Escape')
  await expect(p.locator('.linkName')).toHaveCount(3)
  await label('Select all').check()
  await btn('Delete selected (3)').click()
  await btn('Confirm deletion').click()
  await text('No links found').waitFor()
  await p.keyboard.press('Control+k')
  await p.getByPlaceholder('Search pages…').fill('security')
  await dialog.getByText('Security').click()
  await btn('Delete account').click()
  await label('Enter your password').fill(pwd)
  await btn('Confirm deletion').click()
  await p.waitForURL((url) => url.pathname === '/')
})

test('guest preview shows the destination and preserves the full redirect URL', async ({ page }) => {
  const destination = 'https://example.org/launch?source=qr&campaign=spring#details'
  await page.goto('/')
  await page.getByLabel('Destination URL').fill(destination)
  await page.getByRole('button', { name: 'Shorten URL' }).click()
  const result = page.locator('.result a')
  await expect(result).toHaveAttribute('href', /\/r\/[0-9A-Za-z]{7}$/)
  const path = new URL(await result.evaluate((a: HTMLAnchorElement) => a.href)).pathname
  await page.goto(path.replace('/r/', '/preview/'))
  await expect(page.getByText(destination, { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Continue to destination' })).toHaveAttribute('href', path)
  const response = await page.request.get(path, { maxRedirects: 0 })
  expect(response.status()).toBe(302)
  expect(response.headers().location).toBe(destination)
})
