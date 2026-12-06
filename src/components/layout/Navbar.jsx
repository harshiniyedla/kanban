import { Bell, Menu, Search } from 'lucide-react'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import UserProfile from './UserProfile'
import WorkspaceSwitcher from '../WorkspaceSwitcher.jsx'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markLocalNotificationRead,
  markNotificationRead,
  selectNotifications,
  selectUnreadNotificationCount,
} from '../../features/notifications/notificationSlice.js'

const pageTitles = {
  '/': 'Dashboard',
  '/tasks': 'My Tasks',
  '/board': 'Kanban Board',
  '/analytics': 'Analytics',
  '/members': 'Workspace Members',
  '/settings': 'Settings',
}

export default function Navbar({ isNavigationOpen = false, onMenuClick }) {
  const dispatch = useDispatch()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') ?? '')
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false)
  const notifications = useSelector(selectNotifications)
  const unreadCount = useSelector(selectUnreadNotificationCount)
  const notificationStatus = useSelector((state) => state.notifications.status)
  const notificationError = useSelector((state) => state.notifications.error)
  const pageTitle = pageTitles[pathname] ?? 'Workspace'

  return (
    <header className="topbar">
      <div className="topbar-leading">
        <button
          aria-controls="primary-sidebar"
          aria-expanded={isNavigationOpen}
          aria-label={isNavigationOpen ? 'Close navigation' : 'Open navigation'}
          className="icon-button mobile-menu-button"
          onClick={onMenuClick}
          type="button"
        >
          <Menu size={20} />
        </button>
        <div className="topbar-page-title">
          <span className="breadcrumb-label">Workspace</span>
          <span aria-hidden="true" className="breadcrumb-divider">/</span>
          <h1>{pageTitle}</h1>
        </div>
      </div>

      <div className="topbar-actions">
        <WorkspaceSwitcher />
        <button
          aria-label={isMobileSearchOpen ? 'Close search' : 'Open search'}
          className="icon-button mobile-search-button"
          onClick={() => setIsMobileSearchOpen((open) => !open)}
          type="button"
        >
          <Search size={18} />
        </button>
        <label className={`search-field${isMobileSearchOpen ? ' search-field-open' : ''}`}>
          <Search aria-hidden="true" size={17} />
          <input
            aria-label="Search tasks"
            onChange={(event) => {
              const value = event.target.value
              setSearch(value)
              if (pathname === '/tasks') {
                const next = new URLSearchParams(searchParams)
                if (value) next.set('search', value)
                else next.delete('search')
                setSearchParams(next, { replace: true })
              }
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setIsMobileSearchOpen(false)
              }
              if (event.key === 'Enter') {
                navigate(`/tasks${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`)
                setIsMobileSearchOpen(false)
              }
            }}
            placeholder="Search..."
            type="search"
            value={pathname === '/tasks' ? searchParams.get('search') ?? '' : search}
          />
        </label>
        <div className="notification-wrap">
          <button
            aria-expanded={isNotificationsOpen}
            aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
            className="icon-button notification-button"
            onClick={() => {
              const nextOpen = !isNotificationsOpen
              setIsNotificationsOpen(nextOpen)
              if (nextOpen) dispatch(fetchNotifications())
            }}
            type="button"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="notification-dot" />}
          </button>
          {isNotificationsOpen && (
            <div className="popover notification-popover">
              <strong>Notifications</strong>
              {unreadCount > 0 && (
                <button className="panel-link" onClick={() => dispatch(markAllNotificationsRead())} type="button">
                  Mark all read
                </button>
              )}
              {notificationError && <p className="form-submit-error" role="alert">{notificationError}</p>}
              {notificationStatus === 'loading' && <p role="status">Loading notifications…</p>}
              {notifications.length ? (
                <ul className="notification-event-list">
                  {notifications.slice(0, 8).map((notification) => (
                    <li className={notification.readAt ? 'notification-read' : 'notification-unread'} key={notification.id}>
                      <button
                        aria-label={notification.readAt ? 'Notification read' : 'Mark notification as read'}
                        disabled={Boolean(notification.readAt)}
                        onClick={() => {
                          if (notification.live) dispatch(markLocalNotificationRead(notification.id))
                          else dispatch(markNotificationRead(notification.id))
                        }}
                        type="button"
                      >
                        <strong>{notification.message}</strong>
                        <span>{notification.taskTitle ?? notification.task?.title ?? notification.workspace?.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                notificationStatus !== 'loading' && <p>No notifications yet.</p>
              )}
            </div>
          )}
        </div>
        <span aria-hidden="true" className="topbar-separator" />
        <UserProfile />
      </div>
    </header>
  )
}
