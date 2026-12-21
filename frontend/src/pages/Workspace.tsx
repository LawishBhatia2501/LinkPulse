import { lazy, useContext, useEffect, useState } from 'react'
import { NavLink, Link, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  PanelLeft,
  Plus,
  LayoutDashboard,
  Link2,
  ChartNoAxesCombined,
  QrCode,
  Layers,
  Code2,
  Settings,
  LogOut,
  Shield,
  Bell,
  SlidersHorizontal,
  Search,
  ChevronRight,
  CircleHelp,
} from 'lucide-react'
import { Button, Logo, Modal, session, Theme } from '../components/ui'
import { change, client, useData } from '../api'
import './workspace.css'
const Stats = lazy(() => import('./Stats'))
const Links = lazy(() => import('./Links'))
const Studio = lazy(() => import('./Studio'))
const Tools = lazy(() => import('./Tools'))
const entries = [
  ['', 'Overview', LayoutDashboard],
  ['links', 'My Links', Link2],
  ['analytics', 'Analytics', ChartNoAxesCombined],
  ['qr', 'QR Studio', QrCode],
  ['campaigns', 'Campaigns', Layers],
  ['utm', 'UTM Builder', SlidersHorizontal],
  ['api', 'Developer API', Code2],
  ['activity', 'Activity', Bell],
  ['profile', 'Profile', Settings],
  ['security', 'Security', Shield],
] as const
export default function Workspace() {
  const [small, toggle] = useState(false),
    [palette, open] = useState(false),
    [q, find] = useState('')
  const { pathname } = useLocation(),
    user = useContext(session)!,
    nav = useNavigate()
  const page = pathname.split('/')[2] || ''
  const title =
    page === 'create' ? 'Create link' : entries.find(([path]) => page === path)?.[1] || 'Not found'
  const { data } = useData('/activity')
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        open((v) => !v)
        find('')
      }
      if (e.key === 'Escape' && innerWidth <= 980) toggle(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => {
    open(false)
    if (innerWidth <= 980) toggle(false)
  }, [pathname])
  return (
    <div className={'workspace ' + (small ? 'collapsed' : '')}>
      {small && (
        <button
          className="backdrop mobile"
          aria-label="Close navigation"
          onClick={() => toggle(false)}
        />
      )}
      <aside className="sidebar stack">
        <Logo />
        <Button
          variant="outline"
          onClick={() => {
            open(true)
            find('')
          }}
        >
          <Search />
          <span>Quick search</span>
          <kbd>⌘ K</kbd>
        </Button>
        <div className="grow">
          {entries.map(([path, label, Icon], i) => (
            <div key={path}>
              {(i === 4 || i === 7) && <hr />}
              <NavLink
                end={!path}
                to={'/app' + (path ? '/' + path : '')}
                title={label}
                onClick={() => {
                  if (innerWidth <= 980) toggle(false)
                }}
              >
                <Icon />
                <span>{label}</span>
              </NavLink>
            </div>
          ))}
        </div>
        <Link to="/help" title="Help">
          <CircleHelp />
          <span>Help & documentation</span>
        </Link>
        <button
          title="Log out"
          onClick={async () => {
            if (await change('/auth/logout', {}, 'post', 'Signed out')) {
              client.clear()
              nav('/')
            }
          }}
        >
          <LogOut />
          <span>Log out</span>
        </button>
      </aside>
      <main className="work">
        <header className="row between">
          <div className="row">
            <button className="icon" aria-label="Toggle sidebar" onClick={() => toggle(!small)}>
              <PanelLeft />
            </button>
            <Link className="desktop" to="/app">
              Workspace
            </Link>
            <ChevronRight className="desktop" />
            {title}
          </div>
          <div className="row">
            <Theme />
            <Link className="icon relative" to="/app/activity" title="Notifications">
              <Bell />
              {data?.notifications.length > 0 && <i />}
            </Link>
            <Link className="avatar" title={user.name} to="/app/profile">
              {user.name.slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </header>
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="content stack"
        >
          <div className="row between">
            <h1>{title}</h1>
            {page !== 'create' && (
              <Button asChild>
                <Link to="/app/create">
                  <Plus /> Create link
                </Link>
              </Button>
            )}
          </div>
          <Routes>
            <Route index element={<Stats />} />
            <Route path="analytics/:code?" element={<Stats />} />
            <Route path="links" element={<Links />} />
            <Route path="create" element={<Links create />} />
            <Route path="qr" element={<Studio />} />
            {entries.slice(4).map(([path]) => (
              <Route key={path} path={path} element={<Tools page={path} />} />
            ))}
            <Route path="*" element={<Link to="/app">Return to overview</Link>} />
          </Routes>
        </motion.div>
      </main>
      {palette && (
        <Modal title="Quick navigation" close={() => open(false)}>
          <input placeholder="Search pages…" value={q} onChange={(e) => find(e.target.value)} />
          <div className="commands">
            {[...entries, ['create', 'Create link', Plus] as const]
              .filter(([, label]) => label.toLowerCase().includes(q.toLowerCase()))
              .map(([path, label, Icon]) => (
                <Link key={path} to={'/app/' + path} onClick={() => open(false)}>
                  <Icon />
                  {label}
                </Link>
              ))}
          </div>
        </Modal>
      )}
    </div>
  )
}
