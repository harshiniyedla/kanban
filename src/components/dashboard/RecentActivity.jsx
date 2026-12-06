import { CirclePlus, Pencil, Trash2 } from 'lucide-react'
import { useSelector } from 'react-redux'
import {
  getTaskEventLabel,
  selectRecentTaskEvents,
} from '../../features/tasks/taskEvents.js'

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const eventIcons = {
  task_created: CirclePlus,
  task_updated: Pencil,
  task_deleted: Trash2,
}

function formatTime(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Recently' : dateTimeFormatter.format(date)
}

export default function RecentActivity() {
  const events = useSelector(selectRecentTaskEvents)

  return (
    <section aria-labelledby="recent-activity-heading" className="dashboard-panel recent-activity-panel">
      <div className="panel-heading">
        <div>
          <h3 id="recent-activity-heading">Recent activity</h3>
          <p>Latest task changes in this workspace</p>
        </div>
      </div>

      {events.length ? (
        <ul className="recent-activity-list">
          {events.map((event) => {
            const Icon = eventIcons[event.type] ?? Pencil
            return (
              <li className="recent-activity-item" key={event.id}>
                <span className={`recent-activity-icon recent-activity-icon-${event.type}`}>
                  <Icon aria-hidden="true" size={14} />
                </span>
                <span className="recent-activity-copy">
                  <strong>{getTaskEventLabel(event.type)}</strong>
                  <span>{event.taskTitle}</span>
                </span>
                <time dateTime={event.occurredAt}>
                  {formatTime(event.occurredAt)}
                </time>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="recent-activity-empty">
          Task activity will appear here after a task is created, updated, or
          deleted.
        </p>
      )}
    </section>
  )
}
