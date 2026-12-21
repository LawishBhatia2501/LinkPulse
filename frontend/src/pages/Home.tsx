import { useContext, useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  Link2,
  ChartNoAxesCombined,
  LayoutDashboard,
  QrCode,
  MousePointerClick,
  Users,
  Copy,
  Check,
  Code2,
  CalendarDays,
  ChevronDown,
  Plus,
  ShieldCheck,
  ArrowUpRight,
  Layers,
  LockKeyhole,
  Menu,
} from 'lucide-react'
import QRCode from 'qrcode'
import { Waves } from '../components/Waves'
import { Header, Logo, Button, session } from '../components/ui'
import { api, copy, message, short } from '../api'
const repo = import.meta.env.VITE_GITHUB_URL || 'https://github.com/LawishBhatia2501/LinkPulse'
function Spark({ i, wide = false }: { i: number; wide?: boolean }) {
  const paths = [
    '0,40 8,34 14,36 22,27 30,29 38,20 45,23 52,21 61,28 71,17 79,20 88,9 96,13 105,5',
    '0,43 10,36 17,38 23,31 29,32 37,19 45,26 53,16 62,23 70,24 80,11 89,17 97,6 105,9',
    '0,41 8,38 17,31 26,35 37,24 45,26 53,18 60,26 69,19 75,22 87,9 95,12 105,4',
    '0,40 10,34 18,38 29,24 38,27 45,21 55,31 65,26 76,12 86,18 96,8 105,6',
  ]
  const id = 'line' + i + wide
  return (
    <svg viewBox="0 0 105 50" preserveAspectRatio="none" className={wide ? 'wideSpark' : 'spark'}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".38" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon fill={'url(#' + id + ')'} points={paths[i] + ' 105,50 0,50'} />
      <motion.polyline
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        transition={{ duration: 1.1 }}
        viewport={{ once: true }}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        points={paths[i]}
      />
    </svg>
  )
}
function Preview() {
  const [period, set] = useState(0)
  const icons = [Link2, MousePointerClick, Users, Activity]
  const menu = [LayoutDashboard, Link2, ChartNoAxesCombined, QrCode, Layers, Code2]
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="previewFrame"
    >
      <div className="preview">
        <aside>
          <Logo />
          {menu.map((Icon, i) => (
            <Link
              key={i}
              to={['/app', '/app/links', '/app/analytics', '/app/qr', '/app/campaigns', '/app/api'][i]}
            >
              <Icon />
              {['Overview', 'My Links', 'Analytics', 'QR Studio', 'Campaigns', 'Developer API'][i]}
            </Link>
          ))}
        </aside>
        <div className="demoMain">
          <div className="row between">
            <h2 className="row">
              <Menu className="mobile" />
              Overview
            </h2>
            <div className="row">
              <button className="row period" onClick={() => set(1 - period)}>
                <CalendarDays /> Last {period ? 7 : 30} days <ChevronDown />
              </button>
              <Button asChild>
                <Link to="/app/create">
                  <Plus /> Create link
                </Link>
              </Button>
            </div>
          </div>
          <div className="demoCards">
            {icons.map((Icon, i) => (
              <div
                key={i}
                style={
                  { '--tint': ['#579aff', '#a177ff', '#24d0e6', '#39d69f'][i] } as React.CSSProperties
                }
              >
                <div className="row">
                  <span>
                    <Icon />
                  </span>
                  {['Total Links', 'Total Clicks', 'Unique Visitors', 'Active Links'][i]}
                </div>
                <b>
                  {(period ? ['48', '6,824', '4,063', '46'] : ['248', '24,892', '14,638', '236'])[i]}
                </b>
                <Spark i={i} />
                <small>
                  <ArrowUpRight />
                  {(period ? [8, 16, 10, 7] : [12.5, 24.8, 18.2, 9.6])[i]}%
                </small>
              </div>
            ))}
          </div>
          <div className="demoChart">
            <div className="row between">
              <h3>Click activity</h3>
              <span className="row">
                <i />
                Total clicks
              </span>
            </div>
            <Spark i={period} wide />
          </div>
          <small>Demo workspace · Illustrative data</small>
        </div>
      </div>
    </motion.div>
  )
}
export function QRImage({ value }: { value: string }) {
  const [src, set] = useState('')
  useEffect(() => {
    QRCode.toDataURL(value, { margin: 2, width: 320 })
      .then(set)
      .catch(() => set(''))
  }, [value])
  return src ? <img width="144" className="rounded-lg" src={src} alt="QR code" /> : null
}
export default function Home() {
  const user = useContext(session),
    [url, set] = useState(''),
    [result, done] = useState(''),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const to = user ? '/app' : '/register'
  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <Waves />
          <div className="heroText">
            <div className="pill">
              <Activity /> Smart URL Shortener &amp; Analytics
            </div>
            <h1>
              Shorten Smarter.
              <br />
              <span>Track Better.</span>
            </h1>
            <p>
              Turn long URLs into powerful short links, generate custom QR codes,
              <br className="desktop" /> and track every click with real-time analytics.
            </p>
            {result ? (
              <div className="result stack">
                <div className="row between">
                  <a href={result} target="_blank" rel="noreferrer">
                    {result}
                  </a>
                  <Button onClick={() => copy(result)}>
                    <Copy /> Copy
                  </Button>
                </div>
                <QRImage value={result} />
                <button
                  onClick={() => {
                    done('')
                    set('')
                  }}
                >
                  Shorten another URL
                </button>
              </div>
            ) : (
              <form
                className="shortener row"
                onSubmit={async (e) => {
                  e.preventDefault()
                  fail('')
                  wait(true)
                  try {
                    const r = await api.post(user ? '/links' : '/guest', { url: url.trim() })
                    done(short(r.data.code))
                  } catch (e) {
                    fail(message(e))
                  } finally {
                    wait(false)
                  }
                }}
              >
                <Link2 />
                <input
                  required
                  aria-label="Destination URL"
                  type="url"
                  placeholder="Paste your long URL here..."
                  value={url}
                  onChange={(e) => set(e.target.value)}
                />
                <Button disabled={busy}>
                  {busy ? 'Creating…' : 'Shorten URL'} <ArrowRight />
                </Button>
              </form>
            )}
            {error ? (
              <small role="alert">{error}</small>
            ) : (
              <div className="sub row">
                {user ? (
                  <>
                    <Check /> Links saved to your workspace
                  </>
                ) : (
                  <>
                    <ShieldCheck /> Free to use <i /> No sign-up required
                  </>
                )}
              </div>
            )}
          </div>
          <Preview />
        </section>
        <div className="below wrap">
          <section id="features">
            <h2>More than a short link.</h2>
            <div className="bento">
              <article className="panel">
                <ChartNoAxesCombined />
                <h3>See where clicks come from</h3>
                <p>Compare visitors, locations, devices and referral sources across your campaigns.</p>
                <Spark i={3} wide />
              </article>
              <article className="panel">
                <QrCode />
                <h3>QR Studio</h3>
                <p>Scan to open LinkPulse. Add your own colors and logo in the studio.</p>
                <QRImage value={location.origin} />
              </article>
              <article className="panel">
                <LockKeyhole />
                <h3>Control access</h3>
                <p>Set a password, expiration date or click limit.</p>
              </article>
              <article className="panel">
                <Layers />
                <h3>Organize campaigns</h3>
                <p>Build UTM URLs and group related links with tags.</p>
              </article>
            </div>
          </section>
          <section id="how">
            <h2>How it works</h2>
            <div className="grid md:grid-cols-3 gap-4">
              {['Paste a destination URL', 'Share a link or QR code', 'Explore your analytics'].map(
                (v, i) => (
                  <div className="panel" key={i}>
                    <span>0{i + 1}</span>
                    <h3>{v}</h3>
                    <p>
                      {
                        [
                          'Sign in to pick an alias and save your link.',
                          'Copy a short URL or export a print-ready SVG.',
                          'Open the dashboard to see traffic as clicks arrive.',
                        ][i]
                      }
                    </p>
                  </div>
                ),
              )}
            </div>
          </section>
          <section id="developers" className="panel">
            <Code2 />
            <h2>Built for developers</h2>
            <p>Automate link creation and reporting with API keys and JSON endpoints.</p>
            <pre>{'POST /api/links\n{ "url": "https://example.org/launch" }'}</pre>
            <a href="/docs/">
              Explore the API <ArrowUpRight />
            </a>
          </section>
          <section id="faq">
            <h2>Frequently asked questions</h2>
            {[
              'Do I need an account?',
              'How are visitors counted?',
              'Can I change a destination?',
              'How can I report abuse?',
            ].map((v, i) => (
              <details key={v}>
                <summary>
                  {v}
                  <Plus />
                </summary>
                <p>
                  {
                    [
                      'You can shorten links as a guest. Sign up to manage your links and access analytics.',
                      'We estimate unique visitors using a keyed digest of the IP address and user agent. Locations are approximate.',
                      'Yes. Open My Links and choose Edit to update the URL without replacing the short link.',
                      'Use the report form in Help to flag harmful or misleading destinations.',
                    ][i]
                  }
                </p>
              </details>
            ))}
          </section>
          <section className="text-center">
            <h2>Make every link count.</h2>
            <Button asChild>
              <Link to={to}>
                {user ? 'Dashboard' : 'Get started'} <ArrowRight />
              </Link>
            </Button>
          </section>
          <footer className="row">
            <Logo />
            <Link to="/help">Help</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <a href={repo}>
              GitHub <ArrowUpRight />
            </a>
          </footer>
        </div>
      </main>
    </>
  )
}
