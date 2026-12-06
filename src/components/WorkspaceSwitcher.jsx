import { Check, ChevronsUpDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  selectSelectedWorkspace,
  selectWorkspaces,
  selectWorkspace,
} from '../features/workspaces/workspaceSlice.js'

function getInitials(name) {
  return String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export default function WorkspaceSwitcher() {
  const dispatch = useDispatch()
  const workspaces = useSelector(selectWorkspaces)
  const selectedWorkspace = useSelector(selectSelectedWorkspace)
  const [isOpen, setIsOpen] = useState(false)
  const switcherRef = useRef(null)

  useEffect(() => {
    function handlePointerDown(event) {
      if (!switcherRef.current?.contains(event.target)) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  if (!selectedWorkspace) return null

  return (
    <div className="workspace-switcher" ref={switcherRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="workspace-trigger"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <span className="workspace-avatar workspace-avatar-indigo">
          {getInitials(selectedWorkspace.name)}
        </span>
        <span className="workspace-trigger-copy">
          <small>Workspace</small>
          <strong>{selectedWorkspace.name}</strong>
        </span>
        <ChevronsUpDown
          aria-hidden="true"
          className="workspace-chevron"
          size={16}
        />
      </button>

      {isOpen && (
        <div className="popover workspace-menu" role="menu">
          <p className="popover-label">Switch workspace</p>
          {workspaces.map((workspace) => (
            <button
              aria-current={
                workspace.id === selectedWorkspace.id ? 'true' : undefined
              }
              className="workspace-option"
              key={workspace.id}
              onClick={() => {
                dispatch(selectWorkspace(workspace.id))
                setIsOpen(false)
              }}
              role="menuitem"
              type="button"
            >
              <span className="workspace-avatar workspace-avatar-indigo">
                {getInitials(workspace.name)}
              </span>
              <span className="workspace-option-name">{workspace.name}</span>
              {workspace.id === selectedWorkspace.id && (
                <Check
                  aria-label="Selected"
                  className="workspace-check"
                  size={16}
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
