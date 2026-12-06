import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Kanban,
  ListTodo,
  Plus,
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import StatCard from '../components/dashboard/StatCard'
import RecentActivity from '../components/dashboard/RecentActivity.jsx'
import {
  selectDashboardStats,
  selectOverdueTasks,
  selectRecentTasks,
  selectUpcomingDeadlines,
} from '../features/tasks/taskSelectors'
import { selectCurrentUser } from '../features/workspaces/workspaceSlice.js'

const TaskModal = lazy(() => import('../components/TaskModal.jsx'))

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

function taskDueDate(task) {
  const value = task.dueDate ?? task.due_date

  if (!value) {
    return null
  }

  const date =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value)

  return Number.isNaN(date.getTime()) ? null : date
}

function displayDate(task) {
  const dueDate = taskDueDate(task)
  return dueDate ? dateFormatter.format(dueDate) : 'No due date'
}

function displayStatus(status) {
  const normalized = String(status ?? '').trim().toLowerCase()

  if (normalized === 'processing') {
    return 'In Progress'
  }

  if (normalized === 'done') {
    return 'Done'
  }

  if (normalized === 'pending') {
    return 'Pending'
  }

  return status || 'Unassigned'
}

function statusTone(status) {
  const normalized = String(status ?? '').trim().toLowerCase()
  if (normalized === 'done') return 'done'
  if (normalized === 'processing') return 'processing'
  return 'pending'
}

function priorityTone(priority) {
  const normalized = String(priority ?? '').trim().toLowerCase()
  if (normalized === 'high') return 'high'
  if (normalized === 'low') return 'low'
  if (normalized === 'urgent') return 'urgent'
  return 'medium'
}

function TaskOverview({ stats }) {
  const overviewItems = [
    { label: 'Total tasks', count: stats.total, tone: 'total' },
    { label: 'Pending', count: stats.pending, tone: 'pending' },
    { label: 'In progress', count: stats.inProgress, tone: 'processing' },
    { label: 'Completed', count: stats.completed, tone: 'done' },
  ]

  return (
    <section aria-labelledby="task-overview-heading" className="dashboard-panel overview-panel">
      <div className="panel-heading">
        <div>
          <h3 id="task-overview-heading">Task overview</h3>
          <p>Progress across all your tasks</p>
        </div>
        <span className="panel-heading-icon">
          <BarChart3 aria-hidden="true" size={17} />
        </span>
      </div>
      <div
        aria-label={`${stats.completed} of ${stats.total} tasks completed`}
        className="overview-progress"
        role="img"
      >
        <span
          className="overview-progress-fill"
          style={{ width: `${stats.completionPercentage}%` }}
        />
      </div>
      <div className="overview-stats">
        {overviewItems.map(({ label, count, tone }) => (
          <div className="overview-stat" key={label}>
            <span className={`overview-stat-dot overview-stat-dot-${tone}`} />
            <span className="overview-stat-label">{label}</span>
            <strong>{count}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}

function TaskRows({ tasks, emptyMessage, kind = 'recent' }) {
  if (!tasks.length) {
    return <p className="task-list-empty">{emptyMessage}</p>
  }

  return (
    <div className={`task-row-list task-row-list-${kind}`}>
      {tasks.map((task, index) => (
        <article
          className={`task-row${kind === 'overdue' ? ' task-row-overdue' : ''}`}
          key={task.id ?? task._id ?? `${task.title}-${index}`}
        >
          <span className="task-row-main">
            <strong className="task-row-title">{task.title || 'Untitled task'}</strong>
            {kind !== 'recent' && (
              <span className="task-row-date">{displayDate(task)}</span>
            )}
          </span>
          {kind === 'recent' ? (
            <>
              <span className={`priority-badge priority-${priorityTone(task.priority)}`}>
                {task.priority || 'Medium'}
              </span>
              <span className={`status-badge status-${statusTone(task.status)}`}>
                {displayStatus(task.status)}
              </span>
              <span className="recent-task-date">{displayDate(task)}</span>
            </>
          ) : (
            <span
              className={`deadline-date${kind === 'overdue' ? ' deadline-date-overdue' : kind === 'upcoming' ? ' deadline-date-soon' : ''}`}
            >
              {kind === 'overdue' && <AlertCircle aria-hidden="true" size={13} />}
              {displayDate(task)}
            </span>
          )}
        </article>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const currentUser = useSelector(selectCurrentUser)
  const stats = useSelector(selectDashboardStats)
  const recentTasks = useSelector(selectRecentTasks)
  const upcomingDeadlines = useSelector(selectUpcomingDeadlines).slice(0, 4)
  const overdueTasks = useSelector(selectOverdueTasks).slice(0, 4)

  return (
    <section className="page-section dashboard-page">
      <div className="page-heading dashboard-heading">
        <div>
          <p className="eyebrow">Overview</p>
          <h2>Welcome back, {currentUser.name}</h2>
          <p className="page-description">
            Here’s what’s happening across your workspace today.
          </p>
        </div>
        <button
          className="primary-button"
          onClick={() => setIsCreateDialogOpen(true)}
          type="button"
        >
          <Plus aria-hidden="true" size={16} />
          Create New Task
        </button>
      </div>

      <div className="dashboard-stat-grid grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          detail="Across all statuses"
          icon={ListTodo}
          title="Total Tasks"
          value={stats.total}
          tone="indigo"
        />
        <StatCard
          detail={`${stats.completed} of ${stats.total} tasks`}
          icon={CheckCircle2}
          title="Completed Tasks"
          value={stats.completed}
          tone="green"
        />
        <StatCard
          detail="Awaiting completion"
          icon={Clock3}
          title="Pending Tasks"
          value={stats.pending}
          tone="amber"
        />
        <StatCard
          detail="Of all tasks completed"
          icon={BarChart3}
          title="Completion Percentage"
          value={`${stats.completionPercentage.toFixed(1)}%`}
          tone="violet"
        />
      </div>

      <TaskOverview stats={stats} />

      <section aria-labelledby="quick-actions-heading" className="quick-actions">
        <div className="quick-actions-heading">
          <h3 id="quick-actions-heading">Quick actions</h3>
          <p>Pick up where you left off</p>
        </div>
        <button
          className="quick-action-card"
          onClick={() => setIsCreateDialogOpen(true)}
          type="button"
        >
          <span className="quick-action-icon quick-action-icon-primary">
            <Plus aria-hidden="true" size={18} />
          </span>
          <span>
            <strong>Create New Task</strong>
            <small>Add a task to your workspace</small>
          </span>
          <ArrowRight aria-hidden="true" className="quick-action-arrow" size={16} />
        </button>
        <Link className="quick-action-card" to="/board">
          <span className="quick-action-icon quick-action-icon-blue">
            <Kanban aria-hidden="true" size={18} />
          </span>
          <span>
            <strong>View Kanban Board</strong>
            <small>See tasks by their current status</small>
          </span>
          <ArrowRight aria-hidden="true" className="quick-action-arrow" size={16} />
        </Link>
        <Link className="quick-action-card" to="/analytics">
          <span className="quick-action-icon quick-action-icon-violet">
            <BarChart3 aria-hidden="true" size={18} />
          </span>
          <span>
            <strong>View Analytics</strong>
            <small>Explore workspace progress</small>
          </span>
          <ArrowRight aria-hidden="true" className="quick-action-arrow" size={16} />
        </Link>
      </section>

      <div className="dashboard-lower-grid grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section aria-labelledby="recent-tasks-heading" className="dashboard-panel recent-panel">
          <div className="panel-heading">
            <div>
              <h3 id="recent-tasks-heading">Recent tasks</h3>
              <p>Your latest workspace activity</p>
            </div>
            <Link className="panel-link" to="/tasks">
              All tasks <ArrowRight aria-hidden="true" size={14} />
            </Link>
          </div>
          <div className="recent-task-table-wrap">
            <div aria-hidden="true" className="recent-task-table-header">
              <span>Task</span>
              <span>Priority</span>
              <span>Status</span>
              <span>Due date</span>
            </div>
            <TaskRows
              emptyMessage="Tasks you create will show up here."
              tasks={recentTasks}
            />
          </div>
        </section>

        <div className="deadline-panels">
          <section aria-labelledby="upcoming-heading" className="dashboard-panel deadline-panel">
            <div className="panel-heading">
              <div>
                <h3 id="upcoming-heading">Upcoming deadlines</h3>
                <p>Due within the next 7 days</p>
              </div>
              <span className="panel-heading-icon panel-heading-icon-blue">
                <CalendarClock aria-hidden="true" size={17} />
              </span>
            </div>
            <TaskRows
              emptyMessage="No upcoming deadlines. You’re all clear."
              kind="upcoming"
              tasks={upcomingDeadlines}
            />
          </section>

          <section aria-labelledby="overdue-heading" className="dashboard-panel deadline-panel overdue-panel">
            <div className="panel-heading">
              <div>
                <h3 id="overdue-heading">Overdue tasks</h3>
                <p>Past due and still need attention</p>
              </div>
              <span className="panel-heading-icon panel-heading-icon-red">
                <AlertCircle aria-hidden="true" size={17} />
              </span>
            </div>
            <TaskRows
              emptyMessage="No overdue tasks."
              kind="overdue"
              tasks={overdueTasks}
            />
          </section>
        </div>
      </div>

      <RecentActivity />

      {isCreateDialogOpen && (
        <Suspense fallback={<div className="dialog-loading" role="status">Loading task form...</div>}>
          <TaskModal onClose={() => setIsCreateDialogOpen(false)} />
        </Suspense>
      )}
    </section>
  )
}
