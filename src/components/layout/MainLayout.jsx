import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import TaskEventToast from '../TaskEventToast.jsx'
import RealtimeBridge from '../RealtimeBridge.jsx'
import { useDispatch, useSelector } from 'react-redux'
import { useEffect } from 'react'
import { fetchWorkspaceActivity } from '../../features/tasks/taskEvents.js'
import { fetchWorkspaceTasks } from '../../features/tasks/taskSlice.js'
import {
  selectIsAuthenticated,
} from '../../features/auth/authSlice.js'
import { selectSelectedWorkspaceId } from '../../features/workspaces/workspaceSlice.js'
import Navbar from './Navbar'
import Sidebar from './Sidebar'

export default function MainLayout() {
  const dispatch = useDispatch()
  const authenticated = useSelector(selectIsAuthenticated)
  const workspaceId = useSelector(selectSelectedWorkspaceId)
  const [openNavigationPath, setOpenNavigationPath] = useState(null)
  const { pathname } = useLocation()
  const isNavigationOpen = openNavigationPath === pathname

  useEffect(() => {
    if (!authenticated || !workspaceId) return
    dispatch(fetchWorkspaceTasks(workspaceId))
    dispatch(fetchWorkspaceActivity(workspaceId))
  }, [authenticated, dispatch, workspaceId])

  return (
    <div className="app-shell">
      <RealtimeBridge />
      <Sidebar
        isMobileOpen={isNavigationOpen}
        onClose={() => setOpenNavigationPath(null)}
      />
      <main className="main-content">
        <Navbar
          isNavigationOpen={isNavigationOpen}
          onMenuClick={() =>
            setOpenNavigationPath(isNavigationOpen ? null : pathname)
          }
        />
        <div className="page-content">
          <Outlet />
        </div>
      </main>
      <TaskEventToast />
    </div>
  )
}
