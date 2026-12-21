import { Slot } from '@radix-ui/react-slot'
import * as Dialog from '@radix-ui/react-dialog'
import { cva } from 'class-variance-authority'
import { cn } from '../lib/utils'
import { Link } from 'react-router-dom'
import { Menu, Moon, Sun, X, ArrowUpRight } from 'lucide-react'
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from 'react'
const buttonVariants = cva(
  'btn inline-flex justify-center items-center gap-2 font-semibold transition disabled:opacity-50 disabled:pointer-events-none',
  {
    variants: {
      variant: { default: 'primary', outline: 'outlineBtn', ghost: 'ghost', danger: 'danger' },
    },
    defaultVariants: { variant: 'default' },
  },
)
export function Button({
  asChild,
  variant,
  className,
  ...props
}: ComponentProps<'button'> & {
  asChild?: boolean
  variant?: 'default' | 'outline' | 'ghost' | 'danger'
}) {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(buttonVariants({ variant }), className)} {...props} />
}
export function Logo() {
  return (
    <Link to="/" className="brand">
      <img src="/pulse.svg" alt="" />
      LinkPulse
    </Link>
  )
}
export const session = createContext<{ name: string; email: string } | null>(null)
export function Theme() {
  const [light, set] = useState(document.documentElement.classList.contains('light'))
  return (
    <button
      className="icon"
      title="Toggle theme"
      onClick={() => {
        document.documentElement.classList.toggle('light')
        localStorage.theme = light ? 'dark' : 'light'
        set(!light)
      }}
    >
      {light ? <Moon /> : <Sun />}
    </button>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog.Root open onOpenChange={(v) => !v && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content aria-describedby={undefined} className="panel modal">
          <div className="row between mb-5">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Header() {
  const user = useContext(session),
    [open, set] = useState(false)
  return (
    <header className="site">
      <div className="wrap row between">
        <Logo />
        <nav className={open ? 'opened' : ''} onClick={() => set(false)}>
          <a href="/#features">Features</a>
          <a href="/#how">How it works</a>
          <a href="/#developers">Developers</a>
          <a href="/#faq">FAQ</a>
          {!user && (
            <Link className="mobile" to="/login">
              Log in
            </Link>
          )}
        </nav>
        <div className="row navtools">
          <Theme />
          <span className="divider" />
          {!user && (
            <Link className="login" to="/login">
              Log in
            </Link>
          )}
          <Button asChild>
            <Link to={user ? '/app' : '/register'}>
              {user ? 'Dashboard' : 'Get started'} <ArrowUpRight />
            </Link>
          </Button>
          <button aria-label="Menu" className="icon mobile" onClick={() => set(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
