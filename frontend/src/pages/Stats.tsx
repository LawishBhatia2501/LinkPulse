import { useState, useEffect, useRef } from 'react'
import { Link, useParams, useLocation } from 'react-router-dom'
import { animate } from 'framer-motion'
import {
  AreaChart,
  Area,
  CartesianGrid,
  LineChart,
  Line,
  XAxis,
  YAxis,
  BarChart,
  Bar,
  ResponsiveContainer,
  PieChart,
  Pie,
  Tooltip,
} from 'recharts'
import {
  Download,
  Copy,
  Link2,
  MousePointerClick,
  Activity,
  Users,
  Hourglass,
  TrendingUp,
  ChartNoAxesCombined,
} from 'lucide-react'
import { useData, copy, short, message, type Item } from '../api'
import { Button } from '../components/ui'
import { QRImage } from './Home'
const day = 86400000
const date = (offset = 0) => new Date(Date.now() - offset * day).toISOString().slice(0, 10)
const colors = ['#458aff', '#8565ff', '#21c7d6', '#f49d45', '#39d091', '#f178a9']
const tooltip = {
  contentStyle: { background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 10 },
  itemStyle: { color: 'var(--ink)' },
}
type Point = { name: string; value: number }
function Counter({ value }: { value: number }) {
  const el = useRef<HTMLElement>(null)
  useEffect(() => {
    const c = animate(0, value, {
      duration: 0.45,
      onUpdate: (n) => {
        if (el.current) el.current.textContent = Math.round(n).toLocaleString()
      },
    })
    return () => c.stop()
  }, [value])
  return <b ref={el}>{value}</b>
}
function exportCsv(data: any) {
  const rows = [
    ['Date (UTC)', 'Clicks', 'Unique visitors'],
    ...data.series.map((p: any) => [p.date, p.clicks, p.unique]),
    [],
    ['Dimension', 'Name', 'Clicks'],
    ...['code', 'country', 'region', 'device', 'browser', 'os', 'source', 'hours'].flatMap((k) =>
      data[k].map((p: Point) => [k, p.name, p.value]),
    ),
  ]
  const csv = rows
    .map((row) =>
      row
        .map(
          (v: string) =>
            '"' +
            String(v)
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = 'linkpulse.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export default function Stats() {
  const { code } = useParams(),
    overview = useLocation().pathname.replace(/\/$/, '') === '/app'
  const [from, start] = useState(date(29)),
    [to, end] = useState(date()),
    [unit, group] = useState('day')
  const url =
    '/analytics?' +
    new URLSearchParams({ from: from || date(29), to: to || date(), unit, ...(code ? { code } : {}) })
  const { data: d, error, refetch } = useData(url)
  const { data: link } = useData<Item>(code ? '/links/' + code : '')
  useEffect(() => {
    const interval = setInterval(() => {
      if (!document.hidden) refetch()
    }, 30000)
    return () => clearInterval(interval)
  }, [refetch])
  const delta = (k: string) =>
    d.previous?.[k] ? ((d.totals[k] / d.previous[k] - 1) * 100).toFixed(1) + '%' : '—'
  const cards = d
    ? ([
        [Link2, 'Total links', d.links.total],
        [MousePointerClick, 'Total clicks', d.totals.clicks],
        [Users, 'Unique visitors', d.totals.unique],
        [Activity, 'Active links', d.links.active],
        [Hourglass, 'Expired links', d.links.expired],
        [TrendingUp, 'Click growth', delta('clicks')],
      ] as const)
    : []
  const categories = overview
    ? ['code', 'device']
    : ['code', 'device', 'country', 'region', 'browser', 'os', 'source', 'hours']
  const labels: Record<string, string> = {
    code: 'Top links',
    device: 'Devices',
    country: 'Countries · approximate',
    region: 'Regions · approximate',
    browser: 'Browsers',
    os: 'Operating systems',
    source: 'Referrers',
    hours: 'Peak hours · UTC',
  }
  const Chart = overview ? AreaChart : LineChart
  return (
    <>
      {link && (
        <div className="panel row between">
          <div className="stack break-all">
            <h2>
              /r/{code}{' '}
              <button className="icon" title="Copy link" onClick={() => copy(short(link.code))}>
                <Copy />
              </button>
            </h2>
            <p>{link.url}</p>
            <p>
              {link.status} · Created {link.createdAt.slice(0, 10)} · {link.clicks} lifetime clicks
            </p>
          </div>
          <Link to={'/app/qr?code=' + code}>
            <QRImage value={short(link.code)} />
          </Link>
        </div>
      )}
      <div className="toolbar">
        <label>
          From
          <input value={from} type="date" max={to} onChange={(e) => start(e.target.value)} />
        </label>
        <label>
          Through
          <input type="date" min={from} value={to} onChange={(e) => end(e.target.value)} />
        </label>
        <label>
          Group by
          <select value={unit} onChange={(e) => group(e.target.value)}>
            <option value="day">Daily</option>
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
          </select>
        </label>
        <Button disabled={!d} variant="outline" onClick={() => exportCsv(d)}>
          <Download /> Export CSV
        </Button>
      </div>
      {error ? (
        <p role="alert">{message(error)}</p>
      ) : !d ? (
        <div className="skeleton" />
      ) : (
        <>
          <div className="metrics">
            {cards
              .filter((_, i) => !code || [1, 2, 5].includes(i))
              .map(([Icon, label, value], i) => (
                <article className="panel" key={label}>
                  <div className="row">
                    <Icon style={{ color: colors[i] }} />
                    {label}
                  </div>
                  {typeof value === 'string' ? <b>{value}</b> : <Counter value={value} />}
                </article>
              ))}
          </div>
          {!d.totals.clicks ? (
            <div className="panel empty">
              <ChartNoAxesCombined />
              <h2>No clicks in this period</h2>
              <p>
                {d.links.total
                  ? 'Share a short link or choose another date range.'
                  : 'Create your first short link to start tracking visitors.'}
              </p>
              <Link to={d.links.total ? '/app/links' : '/app/create'}>
                {d.links.total ? 'My Links' : 'Create a link'}
              </Link>
            </div>
          ) : (
            <>
              <article className="panel stack">
                <div className="row between flex-wrap">
                  <h2>Click activity</h2>
                  <div className="row legend">
                    <span>● Total clicks</span>
                    <span>● Unique visitors</span>
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={265}>
                  <Chart data={d.series} margin={{ left: -14, top: 8, right: 14 }}>
                    <defs>
                      <linearGradient id="blue" x1="0" x2="0" y1="0" y2="1">
                        <stop stopColor={colors[0]} stopOpacity=".42" />
                        <stop offset="1" stopColor={colors[0]} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} minTickGap={32} />
                    <YAxis allowDecimals={false} />
                    <Tooltip {...tooltip} />
                    {['clicks', 'unique'].map((k, i) =>
                      overview ? (
                        <Area
                          key={k}
                          type="monotone"
                          dataKey={k}
                          fill={i ? 'transparent' : 'url(#blue)'}
                          stroke={colors[i]}
                          strokeWidth={2.5}
                        />
                      ) : (
                        <Line
                          key={k}
                          dataKey={k}
                          type="monotone"
                          dot={false}
                          stroke={colors[i]}
                          strokeWidth={2.5}
                        />
                      ),
                    )}
                  </Chart>
                </ResponsiveContainer>
                <p>
                  Compared with the preceding period · Clicks {delta('clicks')} · Unique visitors{' '}
                  {delta('unique')}
                </p>
              </article>
              <div className="twocol">
                {categories
                  .filter((k) => !code || k !== 'code')
                  .map((k) => (
                    <article className="panel stack" key={k}>
                      <h3>{labels[k]}</h3>
                      {k === 'device' && (
                        <ResponsiveContainer width="100%" height={146}>
                          <PieChart>
                            <Pie
                              data={d.device.map((p: Point, i: number) => ({
                                ...p,
                                fill: colors[i % 6],
                              }))}
                              dataKey="value"
                              innerRadius={46}
                              outerRadius={68}
                              stroke="none"
                              paddingAngle={2}
                            />
                            <Tooltip {...tooltip} />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                      {k === 'hours' ? (
                        <ResponsiveContainer width="100%" height={218}>
                          <BarChart data={d.hours}>
                            <XAxis dataKey="name" />
                            <Tooltip {...tooltip} />
                            <Bar dataKey="value" fill={colors[0]} radius={5} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        d[k].map((p: Point, i: number) => (
                          <div key={p.name} className="row between rank">
                            <div
                              style={{
                                width: (100 * p.value) / d[k][0].value + '%',
                                background: colors[i % 6],
                              }}
                            />
                            {k === 'code' ? (
                              <Link to={'/app/analytics/' + p.name}>/r/{p.name}</Link>
                            ) : (
                              <span>{p.name}</span>
                            )}
                            <b>{p.value}</b>
                          </div>
                        ))
                      )}
                    </article>
                  ))}
              </div>
              <article className="panel stack">
                <h3>Recent clicks</h3>
                {d.recent.map((r: any) => (
                  <div className="row between flex-wrap" key={r._id}>
                    <Link to={'/app/analytics/' + r.code}>/r/{r.code}</Link>
                    <span>
                      {r.browser} · {r.device} · {r.country}
                    </span>
                    <p>{new Date(r.at).toLocaleString()}</p>
                  </div>
                ))}
              </article>
            </>
          )}
        </>
      )}
    </>
  )
}
