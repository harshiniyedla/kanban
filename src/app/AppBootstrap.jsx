import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { restoreSession, selectIsAuthenticated, sessionExpired } from '../features/auth/authSlice.js'
import { clearTaskEvents } from '../features/tasks/taskEvents.js'
import { clearNotifications } from '../features/notifications/notificationSlice.js'
import { clearTasks } from '../features/tasks/taskSlice.js'
import { fetchWorkspaces, resetWorkspaces } from '../features/workspaces/workspaceSlice.js'

export default function AppBootstrap() {
  const dispatch = useDispatch()
  const authenticated = useSelector(selectIsAuthenticated)
  const initialized = useSelector((state) => state.auth.initialized)

  useEffect(() => {
    dispatch(restoreSession())
  }, [dispatch])

  useEffect(() => {
    if (!initialized) return
    if (authenticated) {
      dispatch(fetchWorkspaces())
      return
    }
    dispatch(clearTasks())
    dispatch(clearTaskEvents())
    dispatch(clearNotifications())
    dispatch(resetWorkspaces())
  }, [authenticated, dispatch, initialized])

  useEffect(() => {
    function handleUnauthorized() {
      dispatch(sessionExpired())
      dispatch(clearTasks())
      dispatch(clearTaskEvents())
      dispatch(clearNotifications())
      dispatch(resetWorkspaces())
    }

    window.addEventListener('kanban:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('kanban:unauthorized', handleUnauthorized)
  }, [dispatch])

  return null
}
