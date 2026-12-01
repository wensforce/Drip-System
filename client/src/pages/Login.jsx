import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const getLoginErrorMessage = (err) => {
  const data = err?.response?.data
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors.map((item) => item.message).filter(Boolean).join('. ')
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message
  }
  if (err?.code === 'ERR_NETWORK') {
    return 'Unable to reach the server. Check your connection and try again.'
  }
  return 'Unable to sign in. Please try again.'
}

const Login = () => {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/drips'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setError('Email and password are required.')
      return
    }

    setIsSubmitting(true)

    try {
      await login({ email: trimmedEmail, password })
      navigate(from, { replace: true })
    } catch (err) {
      setError(getLoginErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center px-page py-12 sm:py-16">
      <div className="mx-auto w-full max-w-[22rem] sm:max-w-[24rem]">
        <header className="mb-8 sm:mb-10">
          <p className="mb-2 text-sm font-medium text-foreground-muted">Admin</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Drip
          </h1>
          <p className="mt-2 text-sm text-foreground-secondary sm:text-base">
            Sign in to manage WhatsApp drip campaigns.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="
            flex flex-col gap-5 rounded-xl border border-glass-border bg-glass p-5
            shadow-glass backdrop-blur-glass-strong backdrop-saturate-150
            sm:gap-6 sm:p-6
          "
          noValidate
        >
          <div className="flex flex-col gap-2">
            <label
              htmlFor="email"
              className="text-sm font-medium text-foreground-secondary"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError('')
              }}
              placeholder="you@company.com"
              disabled={isSubmitting}
              className="
                w-full rounded-md border border-border bg-glass-strong px-3.5 py-3
                text-sm text-foreground outline-none backdrop-blur-sm
                placeholder:text-foreground-muted
                transition-[border-color,box-shadow] duration-200
                hover:border-border-strong
                focus:border-border-focus focus:shadow-[var(--focus-ring)]
                disabled:opacity-60
              "
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="password"
              className="text-sm font-medium text-foreground-secondary"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (error) setError('')
                }}
                placeholder="••••••••"
                disabled={isSubmitting}
                className="
                  w-full rounded-md border border-border bg-glass-strong py-3 pl-3.5 pr-12
                  text-sm text-foreground outline-none backdrop-blur-sm
                  placeholder:text-foreground-muted
                  transition-[border-color,box-shadow] duration-200
                  hover:border-border-strong
                  focus:border-border-focus focus:shadow-[var(--focus-ring)]
                  disabled:opacity-60
                "
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                disabled={isSubmitting}
                className="
                  absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1.5
                  text-foreground-muted transition-colors duration-200
                  hover:bg-primary-muted hover:text-primary-700
                  focus-visible:shadow-[var(--focus-ring)]
                  disabled:opacity-60
                "
              >
                {showPassword ? (
                  <EyeOffIcon className="size-5" />
                ) : (
                  <EyeIcon className="size-5" />
                )}
              </button>
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-border-danger bg-danger-muted px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="
              mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg
              bg-primary px-5 py-3 text-sm font-semibold text-on-primary
              transition-colors duration-150
              hover:bg-primary-hover active:bg-primary-active
              focus-visible:shadow-[var(--focus-ring)]
              disabled:cursor-not-allowed disabled:opacity-60
            "
          >
            {isSubmitting ? (
              <>
                <SpinnerIcon className="size-4 animate-spin" />
                Signing in…
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </form>

        <p className="mt-8 text-center text-xs text-foreground-muted">
          Authorized staff only. Access is by invitation.
        </p>
      </div>
    </main>
  )
}

function SpinnerIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2.5"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function EyeIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.75" />
    </svg>
  )
}

function EyeOffIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 10.7a2.75 2.75 0 0 0 3.7 3.7" />
      <path d="M6.7 6.9C4.3 8.3 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.7 0 3.2-.4 4.5-1" />
      <path d="M14.1 5.4A10.4 10.4 0 0 1 12 5.5C6 5.5 2.5 12 2.5 12" />
      <path d="M17.4 14.2c.9-.7 1.7-1.6 2.4-2.2.4-.4.8-.8 1.2-1.2-.4-.5-2.9-4.3-7.1-5.6" />
    </svg>
  )
}

export default Login
