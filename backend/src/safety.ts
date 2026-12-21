import { lookup } from 'node:dns/promises'
import http from 'node:http'
import https from 'node:https'
import ip from 'ipaddr.js'
import { z } from 'zod'
export function routable(value: string) {
  try {
    const address = ip.process(value)
    return (
      address.range() === 'unicast' &&
      (address.kind() === 'ipv4' || (address.toByteArray()[0] & 224) === 32)
    )
  } catch {
    return false
  }
}
export function allowed(input: string) {
  try {
    const u = new URL(input),
      h = u.hostname
        .toLowerCase()
        .replace(/\.$/, '')
        .replace(/^\[|\]$/g, '')
    if (
      !['http:', 'https:'].includes(u.protocol) ||
      u.username ||
      u.password ||
      /[\x00-\x20\\]/.test(input)
    )
      return false
    if (ip.isValid(h)) return routable(h)
    const blocked = [
      'localhost',
      'local',
      'internal',
      'lan',
      'home.arpa',
      'test',
      'invalid',
      ...(process.env.BLOCKED_DOMAINS || '')
        .toLowerCase()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ]
    return h.includes('.') && !blocked.some((b) => h === b || h.endsWith('.' + b))
  } catch {
    return false
  }
}
export const destination = z
  .string()
  .trim()
  .max(2048)
  .refine(allowed, 'Enter a public HTTP or HTTPS URL without credentials.')
  .transform((v) => new URL(v).href)
export async function check(input: string, hops = 0): Promise<number> {
  if (hops > 3 || !allowed(input)) return 0
  const u = new URL(input)
  if (u.port) return 0
  const addresses = await lookup(u.hostname.replace(/^\[|\]$/g, ''), { all: true })
  if (!addresses.length || !addresses.every((a) => routable(a.address))) return 0
  const target = addresses[0]
  // Use the approved address for the actual socket while retaining the original Host and TLS identity.
  const result = await new Promise<{ status: number; location?: string }>((resolve, reject) => {
    const transport = u.protocol === 'https:' ? https : http
    const req = transport.request(
      u,
      {
        method: 'HEAD',
        agent: false,
        family: target.family,
        lookup: (_name, _options, cb) => cb(null, target.address, target.family),
        signal: AbortSignal.timeout(4000),
      },
      (response) => {
        resolve({ status: response.statusCode || 0, location: response.headers.location })
        response.destroy()
      },
    )
    req.on('error', reject)
    req.end()
  })
  if (result.status >= 300 && result.status < 400 && result.location)
    return check(new URL(result.location, u).href, hops + 1)
  return result.status
}
