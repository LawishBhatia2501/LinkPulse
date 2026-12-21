import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight } from 'lucide-react'
import { api, client, message } from '../api'
import { Button, Logo, Theme } from '../components/ui'
const titles = {
  register: 'Create your account',
  login: 'Welcome back',
  forgot: 'Forgot password?',
  reset: 'Choose a new password',
}
export default function Auth({ mode }: { mode: keyof typeof titles }) {
  const creating = mode === 'register',
    reset = mode === 'reset',
    forgot = mode === 'forgot'
  const [visible, set] = useState(false),
    [notice, show] = useState(''),
    [error, fail] = useState('')
  const nav = useNavigate(),
    [params] = useSearchParams()
  const schema = z.object({
    email: reset ? z.string().optional() : z.email(),
    name: creating ? z.string().trim().min(1).max(60) : z.string().optional(),
    password: forgot
      ? z.string().optional()
      : z
          .string()
          .min(creating || reset ? 10 : 1)
          .max(72),
  })
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) })
  const pwd = watch('password') || ''
  const strength =
    Number(pwd.length >= 10) +
    Number(pwd.length >= 14) +
    Number(/[A-Z]/.test(pwd)) +
    Number(/[^a-zA-Z]/.test(pwd))
  return (
    <main className="centerPage">
      <Theme />
      <Logo />
      <form
        className="panel stack narrow"
        onSubmit={handleSubmit(async (data) => {
          fail('')
          try {
            await api.post('/auth/' + mode, { ...data, token: params.get('token') || undefined })
            if (forgot)
              return show('If the address is registered, check your inbox for reset instructions.')
            client.clear()
            nav(reset ? '/login' : '/app')
          } catch (e) {
            fail(message(e))
          }
        })}
      >
        <h1>{titles[mode]}</h1>
        {creating && (
          <label>
            Name
            <input autoComplete="name" {...register('name')} />
            <small>{errors.name?.message}</small>
          </label>
        )}
        {!reset && (
          <label>
            Email
            <input type="email" autoComplete="email" {...register('email')} />
            <small>{errors.email?.message}</small>
          </label>
        )}
        {!forgot && (
          <label>
            Password
            <div className="relative">
              <input
                className="pr-12"
                type={visible ? 'text' : 'password'}
                autoComplete={creating || reset ? 'new-password' : 'current-password'}
                {...register('password')}
              />
              <button
                type="button"
                className="icon eye"
                title="Show or hide password"
                onClick={() => set(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <small>{errors.password?.message}</small>
            {(creating || reset) && (
              <>
                <progress max="4" value={strength} aria-label="Password strength" />
                Use at least 10 characters
              </>
            )}
          </label>
        )}
        {mode === 'login' && <Link to="/forgot">Forgot password?</Link>}
        {notice && <p role="status">{notice}</p>}
        {error && <small role="alert">{error}</small>}
        <Button disabled={isSubmitting}>
          {creating
            ? 'Create account'
            : reset
              ? 'Reset password'
              : forgot
                ? 'Send reset link'
                : 'Log in'}{' '}
          <ArrowRight />
        </Button>
        <Link to={mode === 'login' ? '/register' : '/login'}>
          {mode === 'login' ? 'Create an account' : 'Back to log in'}
        </Link>
      </form>
    </main>
  )
}
