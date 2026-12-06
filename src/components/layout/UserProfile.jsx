import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { logoutUser } from '../../features/auth/authSlice.js'
import {
  selectCurrentUser,
  selectCurrentWorkspaceRole,
} from '../../features/workspaces/workspaceSlice.js'

export default function UserProfile() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const currentUser = useSelector(selectCurrentUser)
  const role = useSelector(selectCurrentWorkspaceRole)
  const [isOpen, setIsOpen] = useState(false)
  const profileRef = useRef(null)
  const initials = currentUser.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

  useEffect(() => {
    function handlePointerDown(event) {
      if (!profileRef.current?.contains(event.target)) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  return (
    <div className="user-profile" ref={profileRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="profile-trigger"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <span className="profile-avatar">{initials}</span>
        <span className="profile-copy">
          <strong>{currentUser.name}</strong>
          <small>Workspace {role.toLowerCase()}</small>
        </span>
        <ChevronDown aria-hidden="true" className="profile-chevron" size={15} />
      </button>

      {isOpen && (
        <div className="popover profile-menu" role="menu">
          <div className="profile-menu-heading">
            <span className="profile-avatar">{initials}</span>
            <span>
              <strong>{currentUser.name}</strong>
              <small>{currentUser.email}</small>
            </span>
          </div>
          <div className="popover-divider" />
          <Link
            className="profile-menu-link"
            onClick={() => setIsOpen(false)}
            role="menuitem"
            to="/settings"
          >
            <UserRound aria-hidden="true" size={16} />
            My profile
          </Link>
          <Link
            className="profile-menu-link"
            onClick={() => setIsOpen(false)}
            role="menuitem"
            to="/settings"
          >
            <Settings aria-hidden="true" size={16} />
            Account settings
          </Link>
          <button
            className="profile-menu-link profile-signout"
            onClick={() => {
              dispatch(logoutUser())
              setIsOpen(false)
              navigate('/login', { replace: true })
            }}
            role="menuitem"
            type="button"
          >
            <LogOut aria-hidden="true" size={16} />
            Log out
          </button>
        </div>
      )}
    </div>
  )
}
