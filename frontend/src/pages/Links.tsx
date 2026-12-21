import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Papa from 'papaparse'
import {
  Copy,
  ChartNoAxesCombined,
  QrCode,
  Trash2,
  Pencil,
  Share2,
  Power,
  Activity,
  Upload,
  LayoutGrid,
  List,
  Link2,
  Eye,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, Modal } from '../components/ui'
import { change, copy, message, short, useData, api, client, type Item } from '../api'
export const parseTags = (value: string) =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
type Campaign = { _id: string; name: string }
function Editor({ item, close }: { item?: Item; close: () => void }) {
  const [params] = useSearchParams()
  const [url, set] = useState(item?.url || params.get('url') || ''),
    [code, alias] = useState(item?.code || ''),
    [busy, wait] = useState(false)
  const { data } = useData<Campaign[]>('/campaigns')
  const valid = !code || /^[a-zA-Z0-9_-]{3,48}$/.test(code)
  const date = item?.expires ? new Date(item.expires) : null
  return (
    <Modal title={item ? 'Edit link' : 'Create link'} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
          wait(true)
          const payload = {
            url,
            code: code || undefined,
            description: form.description,
            tags: parseTags(form.tags),
            campaign: form.campaign || null,
            expires: form.expires ? new Date(form.expires).toISOString() : null,
            limit: form.limit ? Number(form.limit) : null,
            password: form.remove ? null : form.password || undefined,
          }
          const result = await change(
            item ? '/links/' + item.code : '/links',
            payload,
            item ? 'patch' : 'post',
            item ? 'Link updated' : 'Link created',
          )
          wait(false)
          if (result) {
            close()
            if (!item)
              toast(short(result.code), {
                action: { label: 'Copy', onClick: () => copy(short(result.code)) },
              })
          }
        }}
      >
        <label>
          Destination URL
          <input
            type="url"
            required
            maxLength={2048}
            value={url}
            onChange={(e) => set(e.target.value)}
            placeholder="https://example.com/launch"
          />
          {url && !/^https?:\/\//i.test(url) && <small>Use HTTP or HTTPS.</small>}
        </label>
        {!item && (
          <label>
            Custom alias
            <input
              placeholder="Leave blank for a random code"
              value={code}
              onChange={(e) => alias(e.target.value)}
            />
            {!valid && <small>Use 3–48 letters, digits, underscores or dashes.</small>}
          </label>
        )}
        <p className="accent break-all">{short(code || 'your-code')}</p>
        <label>
          Description
          <input name="description" maxLength={300} defaultValue={item?.description} />
        </label>
        <div className="twocol">
          <label>
            Tags
            <input name="tags" placeholder="social, newsletter" defaultValue={item?.tags.join(', ')} />
          </label>
          <label>
            Campaign
            <select
              name="campaign"
              key={data?.length}
              defaultValue={item?.campaign || params.get('campaign') || ''}
            >
              <option value="">None</option>
              {data?.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Expires at
            <input
              type="datetime-local"
              name="expires"
              defaultValue={
                date ? new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''
              }
            />
          </label>
          <label>
            Click limit
            <input
              type="number"
              min="1"
              name="limit"
              defaultValue={item?.limit || ''}
              placeholder="Unlimited"
            />
          </label>
        </div>
        <label>
          Link password
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={4}
            placeholder={item?.protected ? 'Leave blank to keep password' : 'Optional'}
          />
        </label>
        {item?.protected && (
          <label className="check">
            <input type="checkbox" name="remove" />
            Remove password
          </label>
        )}
        <Button disabled={busy || !valid || !/^https?:\/\//i.test(url) || !data}>
          {item ? 'Save changes' : 'Create link'}
        </Button>
      </form>
    </Modal>
  )
}
export default function Links({ create = false }: { create?: boolean }) {
  const nav = useNavigate(),
    [params] = useSearchParams()
  const [q, search] = useState(''),
    [filters, filter] = useState<Record<string, string>>({ campaign: params.get('campaign') || '' }),
    [page, go] = useState(1)
  const [editing, edit] = useState<Item>(),
    [selection, select] = useState<string[]>([]),
    [deleting, remove] = useState<string[]>([]),
    [grid, view] = useState(false),
    [upload, setUpload] = useState(false),
    [busy, setBusy] = useState(false),
    [report, setReport] = useState('')
  const { data: campaigns } = useData<Campaign[]>('/campaigns')
  function update(k: string, v: string) {
    filter((old) => ({ ...old, [k]: v }))
    go(1)
    select([])
  }
  useEffect(() => {
    const timeout = setTimeout(() => update('q', q), 300)
    return () => clearTimeout(timeout)
  }, [q])
  const query = new URLSearchParams({
    ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
    page: String(page),
  })
  const { data, error } = useData<{ items: Item[]; tags: string[]; total: number }>('/links?' + query)
  async function uploadFile(file: File) {
    if (file.size > 100000) return setReport('File too large. Limit to 100 KB.')
    setBusy(true)
    try {
      const csv = Papa.parse<{ url: string; code?: string; description?: string }>(await file.text(), {
        header: true,
        delimiter: ',',
        skipEmptyLines: true,
      })
      if (csv.errors.length || !csv.meta.fields?.includes('url') || csv.data.length > 50)
        return setReport('Upload a valid CSV with a url header and up to 50 data rows.')
      const errors: string[] = []
      for (const [i, row] of csv.data.entries())
        try {
          await api.post('/links', {
            url: row.url,
            code: row.code || undefined,
            description: row.description,
          })
        } catch (e) {
          errors.push('Row ' + (i + 2) + ' · ' + message(e))
        }
      setReport([String(csv.data.length - errors.length) + ' links created', ...errors].join('\n'))
      client.invalidateQueries()
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search links…"
          aria-label="Search links"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Status" onChange={(e) => update('status', e.target.value)}>
          <option value="">All statuses</option>
          {['Active', 'Inactive', 'Expired'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Tags"
          value={filters.tag || ''}
          onChange={(e) => update('tag', e.target.value)}
        >
          <option value="">All tags</option>
          {[...new Set([...(data?.tags || []), filters.tag].filter(Boolean))].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Campaign"
          value={filters.campaign}
          onChange={(e) => update('campaign', e.target.value)}
        >
          <option value="">All campaigns</option>
          {campaigns?.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Sort" onChange={(e) => update('sort', e.target.value)}>
          <option value="recent">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="clicks">Most clicks</option>
        </select>
        <Button
          variant="outline"
          onClick={() => {
            setReport('')
            setUpload(true)
          }}
        >
          <Upload />
          Import CSV
        </Button>
        <button className="icon" title="Switch view" onClick={() => view(!grid)}>
          {grid ? <List /> : <LayoutGrid />}
        </button>
      </div>
      <div className="toolbar">
        <label>
          Created from
          <input type="date" onChange={(e) => update('from', e.target.value)} />
        </label>
        <label>
          Through
          <input type="date" onChange={(e) => update('to', e.target.value)} />
        </label>
        {!!selection.length && (
          <Button variant="danger" onClick={() => remove(selection)}>
            Delete selected ({selection.length})
          </Button>
        )}
      </div>
      {error ? (
        <p>{message(error)}</p>
      ) : !data ? (
        <div className="skeleton" />
      ) : !data.items.length ? (
        <article className="panel empty">
          <Link2 />
          <h2>No links found</h2>
          <p>Create a short link or try another filter.</p>
          <Link to="/app/create">Create a link</Link>
        </article>
      ) : (
        <div role="table" className={grid ? 'linkGrid' : 'panel linkTable'}>
          {!grid && (
            <div className="linkRow labels" role="row">
              <input
                aria-label="Select all"
                type="checkbox"
                checked={data.items.every((l) => selection.includes(l.code))}
                onChange={(e) => select(e.target.checked ? data.items.map((l) => l.code) : [])}
              />
              <span>Link &amp; destination</span>
              <span>Status</span>
              <span>Clicks</span>
              <span>Created / expires</span>
              <span>Actions</span>
            </div>
          )}
          {data.items.map((l) => (
            <article role="row" key={l.code} className={'linkRow ' + (grid ? 'panel' : '')}>
              <input
                aria-label={'Select ' + l.code}
                type="checkbox"
                checked={selection.includes(l.code)}
                onChange={(e) =>
                  select(
                    e.target.checked ? [...selection, l.code] : selection.filter((c) => c !== l.code),
                  )
                }
              />
              <div className="linkName">
                <div className="row">
                  <a
                    href={'/r/' + l.code}
                    target="_blank"
                    rel="noreferrer"
                    title={short(l.code)}
                    className="truncate"
                  >
                    /r/{l.code}
                  </a>
                  <button className="icon" title="Copy link" onClick={() => copy(short(l.code))}>
                    <Copy />
                  </button>
                </div>
                <p title={l.url} className="truncate">
                  {l.url}
                </p>
                <p className="truncate">{l.tags.map((t) => '#' + t).join(' ')}</p>
              </div>
              <span className={'badge ' + l.status}>{l.status}</span>
              <Link to={'/app/analytics/' + l.code}>
                {l.clicks} <span className="countLabel">clicks</span>
              </Link>
              <p>
                {l.createdAt.slice(0, 10)}
                <br />
                {l.expires?.slice(0, 10) || 'No expiry'}
              </p>
              <div>
                <div className="actions">
                  <button title="Edit link" onClick={() => edit(l)}>
                    <Pencil />
                  </button>
                  <button
                    title={l.enabled ? 'Disable' : 'Enable'}
                    onClick={() => change('/links/' + l.code, { enabled: !l.enabled }, 'patch')}
                  >
                    <Power />
                  </button>
                  <Link title="Analytics" to={'/app/analytics/' + l.code}>
                    <ChartNoAxesCombined />
                  </Link>
                  <Link title="QR code" to={'/app/qr?code=' + l.code}>
                    <QrCode />
                  </Link>
                  <Link title="Preview" to={'/preview/' + l.code}>
                    <Eye />
                  </Link>
                  <button
                    title="Share"
                    onClick={() =>
                      navigator.share
                        ? navigator.share({ url: short(l.code) }).catch(() => {})
                        : copy(short(l.code))
                    }
                  >
                    <Share2 />
                  </button>
                  <button
                    title="Check destination"
                    onClick={async () => {
                      const h = await change('/links/' + l.code + '/check', {}, 'post', '')
                      if (h)
                        toast(
                          (h.status ? 'HTTP ' + h.status : 'Unreachable or blocked') +
                            ' · ' +
                            h.ms +
                            ' ms',
                        )
                    }}
                  >
                    <Activity />
                  </button>
                  <button title="Delete link" onClick={() => remove([l.code])}>
                    <Trash2 />
                  </button>
                </div>
                {l.health?.at && (
                  <small title={new Date(l.health.at).toLocaleString()}>
                    {l.health.status || 'Unreachable'} · {l.health.ms} ms · {l.health.at.slice(0, 10)}
                  </small>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="row between">
        <p>
          {data?.total || 0} links · Page {page}
        </p>
        <div className="row">
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => {
              go(page - 1)
              select([])
            }}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={page * 10 >= (data?.total || 0)}
            onClick={() => {
              go(page + 1)
              select([])
            }}
          >
            Next
          </Button>
        </div>
      </div>
      {(create || editing) && (
        <Editor item={editing} close={() => (create ? nav('/app/links') : edit(undefined))} />
      )}
      {!!deleting.length && (
        <Modal title="Delete links?" close={() => remove([])}>
          <p>This permanently deletes {deleting.length} links and their click history.</p>
          <Button
            className="mt-5"
            variant="danger"
            onClick={async () => {
              if (await change('/links', { codes: deleting }, 'delete', 'Deleted')) {
                remove([])
                select([])
                go(1)
              }
            }}
          >
            Confirm deletion
          </Button>
        </Modal>
      )}
      {upload && (
        <Modal
          title="Import CSV"
          close={() => {
            if (!busy) setUpload(false)
          }}
        >
          <div className="stack">
            <p>Use a url header with optional code and description columns. Import up to 50 rows.</p>
            <input
              type="file"
              accept=".csv"
              disabled={busy}
              onChange={(e) => {
                if (e.target.files?.[0]) uploadFile(e.target.files[0])
              }}
            />
            {busy ? 'Creating links…' : <p className="whitespace-pre-wrap">{report}</p>}
          </div>
        </Modal>
      )}
    </>
  )
}
