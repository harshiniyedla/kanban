import {
  AlertCircle,
  CalendarDays,
  GripVertical,
  MessageCircle,
} from 'lucide-react'
import RichTextContent from './RichTextContent'
import SubtaskProgress from './SubtaskProgress'
import { getTaskDueDateStatus } from '../features/tasks/taskSelectors'

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
})

function formatDueDate(dueDate) {
  if (!dueDate) return 'No due date'

  const date = /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
    ? new Date(`${dueDate}T00:00:00`)
    : new Date(dueDate)

  return Number.isNaN(date.getTime()) ? 'No due date' : dateFormatter.format(date)
}

function getInitials(name) {
  return String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export default function TaskCard({
  task,
  provided,
  isDragging = false,
  onClick,
}) {
  const assigneeName = task.assignee?.name || 'Unassigned'
  const priorityClass = String(task.priority ?? 'Medium').toLowerCase()
  const dueDateStatus = getTaskDueDateStatus(task)

  return (
    <article
      className={`kanban-task-card${isDragging ? ' kanban-task-card-dragging' : ''}${dueDateStatus === 'overdue' ? ' kanban-task-card-overdue' : dueDateStatus === 'due-soon' ? ' kanban-task-card-due-soon' : ''}`}
      onClick={(event) => {
        if (!event.target.closest('.task-drag-handle')) {
          onClick?.()
        }
      }}
      onKeyDown={(event) => {
        if (
          event.target === event.currentTarget &&
          (event.key === 'Enter' || event.key === ' ')
        ) {
          event.preventDefault()
          onClick?.()
        }
      }}
      ref={provided.innerRef}
      tabIndex={0}
      aria-label={`Open task details: ${task.title}`}
      {...provided.draggableProps}
    >
      <div className="kanban-task-card-heading">
        <span className="kanban-task-title">{task.title}</span>
        <button
          aria-label={`Drag ${task.title}`}
          className="task-drag-handle"
          type="button"
          {...provided.dragHandleProps}
        >
          <GripVertical aria-hidden="true" size={16} />
        </button>
      </div>
      {task.description && (
        <RichTextContent
          className="kanban-task-description"
          content={task.description}
        />
      )}
      <div className="kanban-task-card-meta">
        <span className={`kanban-priority-badge kanban-priority-${priorityClass}`}>
          {task.priority}
        </span>
      </div>
      {task.subtasks?.length > 0 && (
        <div className="kanban-card-subtask-progress">
          <SubtaskProgress subtasks={task.subtasks} />
        </div>
      )}
      <div className="kanban-task-card-footer">
        <div className="kanban-task-footer-left">
          <span
            aria-label={
              dueDateStatus === 'overdue'
                ? `Overdue: ${formatDueDate(task.dueDate)}`
                : dueDateStatus === 'due-soon'
                  ? `Due soon: ${formatDueDate(task.dueDate)}`
                  : `Due ${formatDueDate(task.dueDate)}`
            }
            className={`kanban-due-date${dueDateStatus === 'overdue' ? ' kanban-due-date-overdue' : dueDateStatus === 'due-soon' ? ' kanban-due-date-soon' : ''}`}
            title={
              dueDateStatus === 'overdue'
                ? 'Overdue'
                : dueDateStatus === 'due-soon'
                  ? 'Due within 7 days'
                  : undefined
            }
          >
            {dueDateStatus === 'overdue' ? (
              <AlertCircle aria-hidden="true" size={13} />
            ) : (
              <CalendarDays aria-hidden="true" size={13} />
            )}
            {formatDueDate(task.dueDate)}
          </span>
          <span className="kanban-task-count" title={`${task.comments?.length ?? 0} comments`}>
            <MessageCircle aria-hidden="true" size={13} />
            {task.comments?.length ?? 0}
          </span>
        </div>
        <span
          aria-label={`Assigned to ${assigneeName}`}
          className="kanban-assignee-avatar"
          title={assigneeName}
        >
          {task.assignee?.avatar ? (
            <img alt="" src={task.assignee.avatar} />
          ) : (
            getInitials(assigneeName)
          )}
        </span>
      </div>
    </article>
  )
}
