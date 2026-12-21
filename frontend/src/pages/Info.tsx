import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Shield, Link2 } from 'lucide-react'
import { api, message, change, useData } from '../api'
import { Button, Logo } from '../components/ui'
export default function Info() {
  const page = useLocation().pathname.slice(1).split('/')[0],
    { code } = useParams()
  const { data, error, isLoading } = useData(code ? '/public/' + code : '')
  const [problem, set] = useState('')
  const pages: Record<string, [string, string]> = {
    help: [
      'Help & documentation',
      'Paste a full HTTP or HTTPS URL to start. Sign in to edit destinations, export analytics, or create QR codes. Open the command palette with Ctrl or ⌘ + K. In My Links, upload a CSV with a url column and optional code and description. Dates in analytics use UTC.',
    ],
    privacy: [
      'Privacy policy',
      'We use essential cookies for sessions. We store account details, links, usage logs and click metadata including device, referral host and approximate location. We estimate visitors with a keyed digest of IP and browser information. Raw IP addresses are not stored in click records. Shared networks and changing devices can affect counts. Link data and associated clicks are kept until deletion. Account deletion removes your account data. Infrastructure operators may maintain separate logs and backups.',
    ],
    terms: [
      'Terms of service',
      'You must own or have permission to share destinations. Do not use this service for malware, phishing, spam, impersonation or unlawful content. Operators may disable abusive links and accounts. Availability and accuracy are not guaranteed. Review destinations before visiting.',
    ],
    expired: [
      'This link is unavailable',
      'This short link has expired, reached its click limit or been disabled. Contact the person who shared it.',
    ],
  }
  const [title, body] = pages[page] || [
    'Page not found',
    'This address does not match a page or short link.',
  ]
  return (
    <main className="centerPage">
      <Logo />
      <article className="panel stack max-w-xl w-full break-words">
        <Link2 />
        {code ? (
          isLoading ? (
            'Loading…'
          ) : error ? (
            <h1>Link not found</h1>
          ) : data.status !== 'Active' ? (
            <Link to="/expired">Link unavailable</Link>
          ) : (
            <>
              <h1>{data.protected ? 'Password required' : 'Link preview'}</h1>
              <p>/r/{code}</p>
              {data.protected ? (
                <form
                  className="stack"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      const r = await api.post(
                        '/r/' + code,
                        Object.fromEntries(new FormData(e.currentTarget)),
                        { baseURL: '/' },
                      )
                      location.assign(r.data.url)
                    } catch (err) {
                      set(message(err))
                    }
                  }}
                >
                  <label>
                    Link password
                    <input required name="password" type="password" />
                  </label>
                  <small role="alert">{problem}</small>
                  <Button>Continue</Button>
                </form>
              ) : (
                <>
                  <p>{data.description}</p>
                  <p className="break-all">{data.url}</p>
                  <Button asChild>
                    <a href={'/r/' + code}>Continue to destination</a>
                  </Button>
                </>
              )}
            </>
          )
        ) : (
          <>
            <h1>{title}</h1>
            <p>{body}</p>
          </>
        )}
        {page === 'help' && (
          <>
            <a className="accent" href="/docs/">
              API reference
            </a>
            <h2>
              <Shield /> Report abuse
            </h2>
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault()
                const f = e.currentTarget
                if (
                  await change(
                    '/report',
                    Object.fromEntries(new FormData(f)),
                    'post',
                    'Report submitted',
                  )
                )
                  f.reset()
              }}
            >
              <label>
                Short code
                <input required name="code" placeholder="abc123" />
              </label>
              <label>
                Reason
                <textarea required minLength={5} name="reason" />
              </label>
              <Button>Submit report</Button>
            </form>
          </>
        )}
        <Link to="/" className="accent">
          Back to home
        </Link>
        <Link to="/help">Help &amp; report abuse</Link>
      </article>
    </main>
  )
}
