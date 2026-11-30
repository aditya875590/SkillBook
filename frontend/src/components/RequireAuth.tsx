import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { getStoredUser } from '../services/auth'
import { authUrl } from '../services/navigation'

export function RequireAuth() {
  const location = useLocation()
  return getStoredUser() ? <Outlet /> : <Navigate replace to={authUrl(location.pathname + location.search + location.hash)} />
}
