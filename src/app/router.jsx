import { createBrowserRouter } from 'react-router-dom'
import MainLayout from '../components/layout/MainLayout'
import RouteLoading from '../components/layout/RouteLoading'
import ProtectedRoute from '../components/ProtectedRoute.jsx'
import Login from '../pages/Login.jsx'
import Register from '../pages/Register.jsx'
import NotFoundPage from '../pages/NotFoundPage'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <ProtectedRoute guestOnly>
        <Login />
      </ProtectedRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <ProtectedRoute guestOnly>
        <Register />
      </ProtectedRoute>
    ),
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    errorElement: <NotFoundPage />,
    children: [
      {
        index: true,
        HydrateFallback: RouteLoading,
        lazy: async () => ({
          Component: (await import('../pages/Dashboard.jsx')).default,
        }),
      },
      {
        path: 'tasks',
        HydrateFallback: RouteLoading,
        lazy: async () => ({ Component: (await import('../pages/Tasks.jsx')).default }),
      },
      {
        path: 'board',
        HydrateFallback: RouteLoading,
        lazy: async () => ({
          Component: (await import('../pages/KanbanBoard.jsx')).default,
        }),
      },
      {
        path: 'analytics',
        HydrateFallback: RouteLoading,
        lazy: async () => ({
          Component: (await import('../pages/Analytics.jsx')).default,
        }),
      },
      {
        path: 'members',
        HydrateFallback: RouteLoading,
        lazy: async () => ({
          Component: (await import('../pages/WorkspaceMembers.jsx')).default,
        }),
      },
      {
        path: 'settings',
        HydrateFallback: RouteLoading,
        lazy: async () => ({ Component: (await import('../pages/Settings.jsx')).default }),
      },
    ],
  },
  {
    path: '*',
    element: (
      <ProtectedRoute>
        <NotFoundPage />
      </ProtectedRoute>
    ),
  },
], { basename })
