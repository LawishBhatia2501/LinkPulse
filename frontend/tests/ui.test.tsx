// @vitest-environment jsdom
import { it, expect, afterEach } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Auth from '../src/pages/Auth'
import { Theme } from '../src/components/ui'
import QRCode from 'qrcode'
afterEach(cleanup)
it('toggles password visibility and gives strength feedback', () => {
  render(
    <MemoryRouter>
      <Auth mode="register" />
    </MemoryRouter>,
  )
  const password = screen.getByLabelText(/Password/, { selector: 'input' })
  fireEvent.change(password, { target: { value: 'Seed-test-12345' } })
  fireEvent.click(screen.getByTitle('Show or hide password'))
  expect(password.getAttribute('type')).toBe('text')
  expect(screen.getByRole('progressbar').getAttribute('value')).toBe('4')
})
it('persists theme choice', () => {
  render(<Theme />)
  fireEvent.click(screen.getByTitle('Toggle theme'))
  expect(localStorage.theme).toBe('light')
})
it('generates a QR image from the exact destination', async () => {
  const data = 'https://example.org/r/example'
  const svg = await QRCode.toString(data, { type: 'svg' })
  expect(svg).toContain('<svg')
})
