import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { selectSelectedWorkspaceId } from '../features/workspaces/workspaceSlice.js'
import {
  getTaskEventLabel,
  selectRecentTaskEvents,
} from '../features/tasks/taskEvents.js'

export default function TaskEventToast() {
  const selectedWorkspaceId = useSelector(selectSelectedWorkspaceId)
  const events = useSelector(selectRecentTaskEvents)
  const [notification, setNotification] = useState(null)
  const lastShownEventId = useRef(null)

  useEffect(() => {
    const event = events.find((item) => item.live)
    if (!event || event.id === lastShownEventId.current) return undefined
    lastShownEventId.current = event.id
    const timeoutId = window.setTimeout(() => setNotification(null), 4200)
    setNotification({
      id: event.id,
      type: event.type,
      taskTitle: event.taskTitle,
      workspaceId: event.workspaceId,
    })
    return () => window.clearTimeout(timeoutId)
  }, [events])

  if (
    !notification ||
    notification.workspaceId !== selectedWorkspaceId
  ) {
    return null
  }

  return (
    <div aria-live="polite" className="task-event-toast" role="status">
      <span className={`task-event-toast-mark task-event-toast-${notification.type}`}>
        <span aria-hidden="true" />
      </span>
      <span className="task-event-toast-copy">
        <strong>{getTaskEventLabel(notification.type)}</strong>
        <span>{notification.taskTitle}</span>
      </span>
      <button
        aria-label="Dismiss task notification"
        className="icon-button"
        onClick={() => setNotification(null)}
        type="button"
      >
        <X aria-hidden="true" size={16} />
      </button>
    </div>
  )
}
