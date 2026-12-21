import { useContext, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react'
import { Button, Modal, session } from '../components/ui'
import { change, copy, client, useData } from '../api'
import { parseTags } from './Links'
function data(e: FormEvent<HTMLFormElement>) {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
}
function UTM() {
  const [values, set] = useState<Record<string, string>>({})
  let result = ''
  try {
    const u = new URL(values.url)
    if (['http:', 'https:'].includes(u.protocol)) {
      for (const [k, v] of Object.entries(values))
        if (k !== 'url' && v) u.searchParams.set('utm_' + k, v)
      result = u.href
    }
  } catch {
    /* incomplete URL */
  }
  return (
    <article className="panel stack">
      <h2>Campaign URL</h2>
      {['url', 'source', 'medium', 'campaign', 'term', 'content'].map((v, i) => (
        <label key={v}>
          {['Destination URL', 'Source', 'Medium', 'Campaign name', 'Term', 'Content'][i]}
          <input
            placeholder={
              ['https://example.com', 'newsletter', 'email', 'summer', 'search keyword', 'hero button'][
                i
              ]
            }
            value={values[v] || ''}
            onChange={(e) => set({ ...values, [v]: e.target.value })}
          />
        </label>
      ))}
      <p className="break-all">{result || 'Add a destination to preview the URL.'}</p>
      {result && (
        <div className="row">
          <Button onClick={() => copy(result)} variant="outline">
            <Copy />
            Copy
          </Button>
          <Button asChild>
            <Link to={'/app/create?url=' + encodeURIComponent(result)}>Shorten URL</Link>
          </Button>
        </div>
      )}
    </article>
  )
}
export default function Tools({ page }: { page: string }) {
  const user = useContext(session)!,
    nav = useNavigate()
  const [confirm, set] = useState(''),
    [token, reveal] = useState('')
  const {
    data: list,
    error,
    isLoading,
  } = useData(page === 'api' ? '/keys' : ['activity', 'campaigns'].includes(page) ? '/' + page : '')
  if (isLoading) return <div className="skeleton" />
  if (error) return <p>Unable to load this page. Please try again.</p>
  if (page === 'utm') return <UTM />
  if (page === 'campaigns')
    return (
      <>
        <form
          className="panel stack"
          onSubmit={async (e) => {
            const f = e.currentTarget,
              v = data(e)
            if (
              await change(
                '/campaigns',
                { name: v.name, tags: parseTags(v.tags) },
                'post',
                'Campaign created',
              )
            )
              f.reset()
          }}
        >
          <h2>New campaign</h2>
          <div className="twocol">
            <label>
              Campaign name
              <input name="name" required maxLength={80} />
            </label>
            <label>
              Tags
              <input name="tags" placeholder="email, launch" />
            </label>
          </div>
          <Button className="self-start">
            <Plus />
            Create campaign
          </Button>
        </form>
        <h2>Campaign performance</h2>
        {!list.length && (
          <p>Create a campaign, then group links in the link editor to compare clicks.</p>
        )}
        <div className="twocol">
          {list.map((c: any) => (
            <article key={c._id} className="panel stack break-all">
              <h2>{c.name}</h2>
              <p>{c.tags.join(' · ')}</p>
              <h3>
                {c.clicks} clicks · {c.links} links
              </h3>
              <div className="row">
                <Link to={'/app/links?campaign=' + c._id}>View links</Link>
                <Link to={'/app/create?campaign=' + c._id}>Add link</Link>
              </div>
            </article>
          ))}
        </div>
      </>
    )
  if (page === 'api')
    return (
      <>
        <article className="panel stack">
          <h2>
            <KeyRound /> API keys
          </h2>
          <p>
            Keys grant link management and analytics access. Keep them on your server.{' '}
            <a href="/docs/">Open Swagger UI</a>
          </p>
          <form
            className="toolbar"
            onSubmit={async (e) => {
              const f = e.currentTarget,
                r = await change('/keys', data(e), 'post', 'Key generated')
              if (r) {
                reveal(r.token)
                f.reset()
              }
            }}
          >
            <input required name="name" aria-label="Key name" placeholder="Key name" maxLength={80} />
            <Button>Generate key</Button>
          </form>
          {token && (
            <Modal title="Save this key now" close={() => reveal('')}>
              <p>This is the only time it will be shown.</p>
              <pre>{token}</pre>
              <Button onClick={() => copy(token)}>Copy key</Button>
            </Modal>
          )}
          {list.map((k: any) => (
            <div key={k._id} className="row between flex-wrap">
              <strong>{k.name}</strong>
              <p>
                {k.uses} requests ·{' '}
                {k.last ? 'Last used ' + new Date(k.last).toLocaleString() : 'Never used'}
              </p>
              <Button variant="outline" onClick={() => set(k._id)}>
                Revoke
              </Button>
            </div>
          ))}
          {confirm && (
            <Modal title="Revoke this API key?" close={() => set('')}>
              <Button
                variant="danger"
                onClick={async () => {
                  if (await change('/keys/' + confirm, {}, 'delete', 'Revoked')) set('')
                }}
              >
                Confirm revocation
              </Button>
            </Modal>
          )}
        </article>
        <article className="panel">
          <h2>Example request</h2>
          <pre>{'curl -H "Authorization: Bearer $LINKPULSE_KEY" ' + location.origin + '/api/links'}</pre>
        </article>
      </>
    )
  if (page === 'activity')
    return (
      <>
        {['notifications', 'expiring', 'activity'].map((k, i) => (
          <article className="panel stack" key={k}>
            <h2>{['Unread notifications', 'Expiring within seven days', 'Account history'][i]}</h2>
            {list[k].map((v: any) => (
              <div className="row between flex-wrap" key={v._id}>
                <span>{v.text || '/r/' + v.code}</span>
                <p>{new Date(v.expires || v.createdAt).toLocaleString()}</p>
              </div>
            ))}
            {!list[k].length ? (
              <p>Nothing here yet.</p>
            ) : (
              i === 0 && (
                <Button className="self-start" onClick={() => change('/activity/read')}>
                  Mark all read
                </Button>
              )
            )}
          </article>
        ))}
      </>
    )
  if (page === 'profile')
    return (
      <form className="panel stack" onSubmit={(e) => change('/me', data(e), 'patch', 'Profile saved')}>
        <h2>Your account</h2>
        <p>{user.email}</p>
        <label>
          Display name
          <input name="name" required defaultValue={user.name} maxLength={60} />
        </label>
        <Button className="self-start">Save profile</Button>
      </form>
    )
  return (
    <>
      <form
        className="panel stack"
        onSubmit={async (e) => {
          const f = e.currentTarget
          if (await change('/me/password', data(e), 'post', 'Password changed')) f.reset()
        }}
      >
        <h2>Change password</h2>
        <label>
          Current password
          <input type="password" name="current" required />
        </label>
        <label>
          New password
          <input type="password" name="password" minLength={10} required />
        </label>
        <p>Changing your password signs out other sessions.</p>
        <Button className="self-start">Change password</Button>
      </form>
      <article className="panel stack">
        <h2>Delete account</h2>
        <p>All links, campaigns, API keys and click records will be permanently removed.</p>
        <Button className="self-start" variant="danger" onClick={() => set('delete')}>
          <Trash2 />
          Delete account
        </Button>
      </article>
      {confirm && (
        <Modal title="Permanently delete your account?" close={() => set('')}>
          <form
            className="stack"
            onSubmit={async (e) => {
              if (await change('/me', data(e), 'delete', 'Account deleted')) {
                client.clear()
                nav('/')
              }
            }}
          >
            <label>
              Enter your password
              <input type="password" required name="password" />
            </label>
            <Button variant="danger">Confirm deletion</Button>
          </form>
        </Modal>
      )}
    </>
  )
}
