import {
  BarChart3,
  CheckSquare,
  LayoutDashboard,
  Settings,
  Users,
  Kanban,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'

const navigation = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
  { label: 'My Tasks', to: '/tasks', icon: CheckSquare },
  { label: 'Kanban Board', to: '/board', icon: Kanban },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  { label: 'Workspace Members', to: '/members', icon: Users },
  { label: 'Settings', to: '/settings', icon: Settings },
]

export default function Sidebar({ isMobileOpen, onClose }) {
  return (
    <>
      {isMobileOpen && (
        <button
          aria-label="Close navigation"
          className="sidebar-backdrop"
          onClick={onClose}
          type="button"
        />
      )}
      <aside
        aria-label="Sidebar"
        className={`sidebar${isMobileOpen ? ' sidebar-mobile-open' : ''}`}
        id="primary-sidebar"
      >
        <div className="sidebar-heading">
          <NavLink
            aria-label="Kanban Task Manager home"
            className="brand"
            onClick={onClose}
            to="/"
          >
            <span className="brand-mark">K</span>
            <span className="brand-name">Kanban Task Manager</span>
          </NavLink>
          <button
            aria-label="Close navigation"
            className="icon-button sidebar-close"
            onClick={onClose}
            type="button"
          >
            <X size={19} />
          </button>
        </div>

        <p className="sidebar-label">Workspace</p>
        <nav aria-label="Main navigation" className="sidebar-nav">
          {navigation.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              aria-label={label}
              className={({ isActive }) =>
                `nav-link${isActive ? ' nav-link-active' : ''}`
              }
              end={end}
              onClick={onClose}
              title={label}
              to={to}
            >
              <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-footer-mark">K</span>
          <span>
            <strong>Kanban Task Manager</strong>
            <small>Task management</small>
          </span>
        </div>
      </aside>
    </>
  )
}
