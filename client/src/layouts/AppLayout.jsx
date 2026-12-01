import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const baseNavItems = [
  { to: '/drips', label: 'Drips', icon: DripsIcon },
  { to: '/templates', label: 'Templates', icon: TemplatesIcon },
  { to: '/logs', label: 'Logs', icon: LogsIcon },
]

const AppLayout = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const isAdmin = user?.role?.toLowerCase() === 'admin'
  const navItems = isAdmin
    ? [
        ...baseNavItems.slice(0, 1),
        { to: '/products', label: 'Products', icon: ProductsIcon },
        ...baseNavItems.slice(1),
      ]
    : baseNavItems

  const handleSignOut = async () => {
    try {
      await logout()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="app-mesh">
      <div className="app-shell flex min-h-dvh flex-col">
        <header className="sticky top-0 z-[var(--z-sticky)] hidden border-b border-white/60 bg-white/55 backdrop-blur-2xl md:block">
          <div className="mx-auto flex h-header max-w-[var(--container-max)] items-center justify-between gap-6 px-page">
            <div className="flex min-w-0 items-center gap-8">
              <Link
                to="/drips"
                className="shrink-0 text-lg font-semibold tracking-tight text-foreground hover:text-foreground"
              >
                Drip
              </Link>

              <nav aria-label="Main" className="flex items-center gap-0.5">
                {navItems.map(({ to, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      [
                        'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150',
                        isActive
                          ? 'bg-white/70 text-foreground shadow-sm'
                          : 'text-foreground-muted hover:bg-white/40 hover:text-foreground',
                      ].join(' ')
                    }
                  >
                    {label}
                  </NavLink>
                ))}
              </nav>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="shrink-0 px-2 py-1.5 text-sm font-medium text-foreground-muted transition-colors duration-150 hover:text-foreground"
            >
              Sign out
            </button>
          </div>
        </header>

        <header className="sticky top-0 z-[var(--z-sticky)] flex h-14 items-center justify-between border-b border-white/60 bg-white/55 px-page backdrop-blur-2xl md:hidden">
          <Link
            to="/drips"
            className="text-base font-semibold tracking-tight text-foreground hover:text-foreground"
          >
            Drip
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="text-sm font-medium text-foreground-muted hover:text-foreground"
          >
            Sign out
          </button>
        </header>

        <main className="mx-auto w-full max-w-[var(--container-max)] flex-1 px-page py-6 pb-24 md:py-8 md:pb-8">
          <Outlet />
        </main>

        <nav
          aria-label="Main"
          className="
            fixed inset-x-0 bottom-0 z-[var(--z-sticky)] border-t border-white/60
            bg-white/60 backdrop-blur-2xl md:hidden
            pb-[max(0.5rem,env(safe-area-inset-bottom))]
          "
        >
          <ul className="mx-auto flex max-w-md items-stretch justify-around px-2 pt-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <li key={to} className="flex-1">
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    [
                      'flex flex-col items-center gap-0.5 px-2 py-2 text-xs font-medium transition-colors duration-150',
                      isActive
                        ? 'text-primary'
                        : 'text-foreground-muted hover:text-foreground',
                    ].join(' ')
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className="size-5" active={isActive} />
                      {label}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}

function DripsIcon({ className, active }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
    </svg>
  )
}

function TemplatesIcon({ className, active }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  )
}

function LogsIcon({ className, active }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  )
}

function ProductsIcon({ className, active }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="M3.3 7 12 12l8.7-5M12 22V12" />
    </svg>
  )
}

export default AppLayout
