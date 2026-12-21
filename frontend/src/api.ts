import axios from 'axios'
import { QueryClient, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
export const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 20000, retry: false } },
})
export const api = axios.create({ baseURL: '/api', headers: { 'X-LinkPulse': '1' } })
let renewing: Promise<unknown> | undefined
api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const c = err.config
    if (err.response?.status === 401 && err.response.data?.code === 'EXPIRED' && !c.retried) {
      c.retried = true
      try {
        await (renewing ??= api.post('/auth/refresh').finally(() => (renewing = undefined)))
        return api(c)
      } catch {
        client.clear()
        if (location.pathname.startsWith('/app')) location.assign('/login')
      }
    }
    throw err
  },
)
export function useData<T = any>(url: string) {
  return useQuery<T>({ queryKey: [url], queryFn: async () => (await api.get(url)).data, enabled: !!url })
}
export function message(e: any) {
  return e.response?.data?.error || e.message || 'Request failed'
}
export async function change(url: string, data?: unknown, method = 'post', success = 'Saved') {
  try {
    const res = await api.request({ url, data, method })
    if (success) toast.success(success)
    client.invalidateQueries()
    return res.data
  } catch (e) {
    toast.error(message(e))
    return null
  }
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard')
  } catch {
    prompt('Copy this value', text)
  }
}
export const short = (code: string) => location.origin + '/r/' + code
export type Item = {
  _id: string
  code: string
  url: string
  description: string
  tags: string[]
  campaign?: string
  clicks: number
  enabled: boolean
  status: string
  protected: boolean
  limit?: number
  expires?: string
  createdAt: string
  health?: { status: number; ms: number; at: string }
}
