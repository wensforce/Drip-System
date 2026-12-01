import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'

/** Redirects authenticated users away from login/register. */
const PublicOnlyRoute = () => {
  const { isAuthenticated, isBootstrapping } = useAuth()

  if (isBootstrapping) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-page">
        <p className="text-sm text-foreground-muted">Loading…</p>
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/drips" replace />
  }

  return <Outlet />
}

export default PublicOnlyRoute
