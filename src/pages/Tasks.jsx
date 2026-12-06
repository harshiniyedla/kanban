import DOMPurify from 'dompurify'
import { CalendarDays, Kanban, ListTodo, Plus, Search } from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { selectTasks } from '../features/tasks/taskSelectors.js'
import { selectSelectedWorkspace } from '../features/workspaces/workspaceSlice.js'
import { selectWorkspacePermissions } from '../features/workspaces/workspaceSlice.js'

const TaskModal = lazy(() => import('../components/TaskModal.jsx'))
const TaskDetailsModal = lazy(() => import('../components/TaskDetailsModal.jsx'))
const DeleteTaskDialog = lazy(() => import('../components/DeleteTaskDialog.jsx'))

function plainDescription(value) {
  return DOMPurify.sanitize(value ?? '', { ALLOWED_TAGS: [], ALLOWED_ATTR: [] })
}

function dueDateValue(task) {
  if (!task.dueDate) return null
  const date = new Date(`${task.dueDate.slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function compareTasks(left, right, sort) {
  if (sort === 'createdAt') return new Date(right.createdAt) - new Date(left.createdAt)
  if (sort === 'dueDate') {
    return (dueDateValue(left)?.getTime() ?? Infinity) - (dueDateValue(right)?.getTime() ?? Infinity)
  }
  if (sort === 'priority') {
    const weights = { Urgent: 0, High: 1, Medium: 2, Low: 3 }
    return weights[left.priority] - weights[right.priority]
  }
  return left.status.localeCompare(right.status) || left.order - right.order
}

function dueFilterMatches(task, filter) {
  if (filter === 'any') return true
  const date = dueDateValue(task)
  if (filter === 'no-date') return !date
  if (!date) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(date)
  if (filter === 'overdue') return task.status !== 'Done' && due < today
  if (filter === 'upcoming') {
    const end = new Date(today)
    end.setDate(end.getDate() + 7)
    return task.status !== 'Done' && due >= today && due <= end
  }
  if (filter === 'completed') return task.status === 'Done'
  return true
}

function formatDueDate(task) {
  const date = dueDateValue(task)
  return date
    ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
    : 'No due date'
}

export default function Tasks() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tasks = useSelector(selectTasks)
  const workspace = useSelector(selectSelectedWorkspace)
  const permissions = useSelector(selectWorkspacePermissions)
  const request = useSelector((state) => state.taskRequest)
  const search = searchParams.get('search') ?? ''
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [assigneeFilter, setAssigneeFilter] = useState('All')
  const [dueFilter, setDueFilter] = useState('any')
  const [sort, setSort] = useState('order')
  const [creating, setCreating] = useState(false)
  const [viewingTaskId, setViewingTaskId] = useState(null)
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [deletingTaskId, setDeletingTaskId] = useState(null)

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks
      .filter((task) => {
        const content = `${task.title} ${plainDescription(task.description)}`.toLowerCase()
        return (!query || content.includes(query)) &&
          (statusFilter === 'All' || task.status === statusFilter) &&
          (priorityFilter === 'All' || task.priority === priorityFilter) &&
          (assigneeFilter === 'All' || task.assignee?.id === assigneeFilter) &&
          dueFilterMatches(task, dueFilter)
      })
      .slice()
      .sort((left, right) => compareTasks(left, right, sort))
  }, [assigneeFilter, dueFilter, priorityFilter, search, sort, statusFilter, tasks])

  const selectedTask = (id) => tasks.find((task) => task.id === id)
  const viewingTask = selectedTask(viewingTaskId)
  const editingTask = selectedTask(editingTaskId)
  const deletingTask = selectedTask(deletingTaskId)

  return (
    <section className="page-section tasks-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{workspace?.name ?? 'Workspace'}</p>
          <h2>My Tasks</h2>
          <p className="page-description">Search, filter, and manage tasks in this workspace.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="secondary-button" to="/board">
            <Kanban aria-hidden="true" size={16} />
            Board view
          </Link>
          {permissions.canCreateTasks && (
            <button className="primary-button" onClick={() => setCreating(true)} type="button">
              <Plus aria-hidden="true" size={16} />
              New task
            </button>
          )}
        </div>
      </div>

      <section aria-label="Task filters" className="dashboard-panel flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-[220px] flex-1">
          Search tasks
          <span className="relative mt-1 flex items-center">
            <Search aria-hidden="true" className="absolute left-3 text-slate-400" size={16} />
            <input
              aria-label="Search tasks by title or description"
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3"
              onChange={(event) => {
                const next = new URLSearchParams(searchParams)
                if (event.target.value) next.set('search', event.target.value)
                else next.delete('search')
                setSearchParams(next, { replace: true })
              }}
              placeholder="Search title or description"
              type="search"
              value={search}
            />
          </span>
        </label>
        <label className="min-w-32">
          Status
          <select className="mt-1 w-full rounded-lg border border-slate-200 p-2" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
            <option>All</option><option>Pending</option><option>Processing</option><option>Done</option>
          </select>
        </label>
        <label className="min-w-32">
          Priority
          <select className="mt-1 w-full rounded-lg border border-slate-200 p-2" onChange={(event) => setPriorityFilter(event.target.value)} value={priorityFilter}>
            <option>All</option><option>Urgent</option><option>High</option><option>Medium</option><option>Low</option>
          </select>
        </label>
        <label className="min-w-36">
          Assignee
          <select className="mt-1 w-full rounded-lg border border-slate-200 p-2" onChange={(event) => setAssigneeFilter(event.target.value)} value={assigneeFilter}>
            <option value="All">Everyone</option>
            <option value="">Unassigned</option>
            {(workspace?.members ?? []).filter((member) => member.status !== 'Invited').map((member) => (
              <option key={member.id} value={member.id}>{member.name}</option>
            ))}
          </select>
        </label>
        <label className="min-w-36">
          Due date
          <select className="mt-1 w-full rounded-lg border border-slate-200 p-2" onChange={(event) => setDueFilter(event.target.value)} value={dueFilter}>
            <option value="any">Any date</option><option value="upcoming">Due in 7 days</option>
            <option value="overdue">Overdue</option><option value="completed">Completed</option>
            <option value="no-date">No due date</option>
          </select>
        </label>
        <label className="min-w-40">
          Sort by
          <select className="mt-1 w-full rounded-lg border border-slate-200 p-2" onChange={(event) => setSort(event.target.value)} value={sort}>
            <option value="order">Board order</option><option value="createdAt">Creation date</option>
            <option value="dueDate">Due date</option><option value="priority">Priority</option>
          </select>
        </label>
      </section>

      {request.error && request.workspaceId === workspace?.id && (
        <p className="form-submit-error" role="alert">{request.error}</p>
      )}
      {request.status === 'loading' && request.workspaceId === workspace?.id && (
        <p className="py-4 text-sm text-slate-500" role="status">Loading workspace tasks…</p>
      )}

      <section aria-label="Tasks" className="dashboard-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <ListTodo aria-hidden="true" className="text-indigo-600" size={18} />
            <h3 className="font-semibold text-slate-900">Tasks</h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{visibleTasks.length}</span>
          </div>
        </div>
        {visibleTasks.length ? (
          <div className="divide-y divide-slate-100">
            {visibleTasks.map((task) => (
              <article className="flex flex-wrap items-center gap-3 px-5 py-4" key={task.id}>
                <button className="min-w-0 flex-1 text-left" onClick={() => setViewingTaskId(task.id)} type="button">
                  <strong className="block truncate text-sm font-semibold text-slate-800">{task.title}</strong>
                  <span className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <CalendarDays aria-hidden="true" size={13} /> {formatDueDate(task)}
                  </span>
                </button>
                <span className={`priority-badge priority-${task.priority.toLowerCase()}`}>{task.priority}</span>
                <span className={`status-badge status-${task.status.toLowerCase() === 'done' ? 'done' : task.status.toLowerCase() === 'processing' ? 'processing' : 'pending'}`}>
                  {task.status === 'Processing' ? 'In Progress' : task.status}
                </span>
                <span className="w-28 truncate text-xs text-slate-500">{task.assignee?.name ?? 'Unassigned'}</span>
                <button className="text-sm font-medium text-indigo-600 hover:text-indigo-800" onClick={() => setEditingTaskId(task.id)} type="button">Edit</button>
                {permissions.canDeleteTasks && (
                  <button className="text-sm font-medium text-rose-600 hover:text-rose-700" onClick={() => setDeletingTaskId(task.id)} type="button">Delete</button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <p className="font-semibold text-slate-700">{tasks.length ? 'No tasks match these filters.' : 'No tasks in this workspace yet.'}</p>
            {!tasks.length && permissions.canCreateTasks && (
              <button className="primary-button mt-4" onClick={() => setCreating(true)} type="button">
                <Plus aria-hidden="true" size={16} /> Create your first task
              </button>
            )}
          </div>
        )}
      </section>

      <Suspense fallback={<div className="dialog-loading" role="status">Loading task details…</div>}>
        {creating && <TaskModal onClose={() => setCreating(false)} />}
        {viewingTask && (
          <TaskDetailsModal
            onClose={() => setViewingTaskId(null)}
            onDelete={() => { setDeletingTaskId(viewingTask.id); setViewingTaskId(null) }}
            onEdit={() => { setEditingTaskId(viewingTask.id); setViewingTaskId(null) }}
            task={viewingTask}
          />
        )}
        {editingTask && <TaskModal onClose={() => setEditingTaskId(null)} task={editingTask} />}
        {deletingTask && <DeleteTaskDialog onClose={() => setDeletingTaskId(null)} taskId={deletingTask.id} taskTitle={deletingTask.title} />}
      </Suspense>
    </section>
  )
}
