import { useSelector } from 'react-redux'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { selectIsAuthenticated } from '../features/auth/authSlice.js'

export default function ProtectedRoute({
  children,
  guestOnly = false,
  redirectTo = '/',
}) {
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const initialized = useSelector((state) => state.auth.initialized)
  const location = useLocation()

  if (!initialized) {
    return (
      <div className="route-loading" role="status">
        Checking your session…
      </div>
    )
  }

  if (guestOnly) {
    return isAuthenticated ? (
      <Navigate replace to={redirectTo} />
    ) : (
      children ?? <Outlet />
    )
  }

  if (!isAuthenticated) {
    return <Navigate replace state={{ from: location }} to="/login" />
  }

  return children ?? <Outlet />
}
