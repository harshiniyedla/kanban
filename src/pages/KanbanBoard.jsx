import { DragDropContext } from '@hello-pangea/dnd'
import DOMPurify from 'dompurify'
import { ListFilter, Search, SlidersHorizontal } from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import KanbanColumn from '../components/KanbanColumn'
import { moveTask } from '../features/tasks/taskSlice'
import { selectTasks } from '../features/tasks/taskSelectors'

const DeleteTaskDialog = lazy(() => import('../components/DeleteTaskDialog.jsx'))
const TaskDetailsModal = lazy(() => import('../components/TaskDetailsModal.jsx'))
const TaskModal = lazy(() => import('../components/TaskModal.jsx'))

const columns = [
  { status: 'Pending', title: 'Pending' },
  { status: 'Processing', title: 'In Progress' },
  { status: 'Done', title: 'Completed' },
]

function taskAssigneeKey(task) {
  return task.assignee?.id || task.assignee?.name || 'unassigned'
}

function compareTaskOrder(left, right) {
  return left.order - right.order
}

function dueDateValue(task) {
  if (!task.dueDate) return Number.POSITIVE_INFINITY
  const date = /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
    ? new Date(`${task.dueDate}T00:00:00`)
    : new Date(task.dueDate)
  return Number.isNaN(date.getTime()) ? Number.POSITIVE_INFINITY : date.getTime()
}

function getDropOrder(targetTasks, visibleTargetTasks, destinationIndex) {
  const nextTask = visibleTargetTasks[destinationIndex]
  if (nextTask) {
    return targetTasks.findIndex((task) => task.id === nextTask.id)
  }

  const previousTask = visibleTargetTasks[destinationIndex - 1]
  if (previousTask) {
    return targetTasks.findIndex((task) => task.id === previousTask.id) + 1
  }

  return targetTasks.length
}

export default function KanbanBoard() {
  const dispatch = useDispatch()
  const tasks = useSelector(selectTasks)
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [assigneeFilter, setAssigneeFilter] = useState('All')
  const [sortByDueDate, setSortByDueDate] = useState(false)
  const [boardError, setBoardError] = useState('')
  const [createTaskStatus, setCreateTaskStatus] = useState(null)
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [viewingTaskId, setViewingTaskId] = useState(null)
  const [deletingTaskId, setDeletingTaskId] = useState(null)
  const editingTask = tasks.find((task) => task.id === editingTaskId)
  const viewingTask = tasks.find((task) => task.id === viewingTaskId)
  const deletingTask = tasks.find((task) => task.id === deletingTaskId)

  const assignees = useMemo(() => {
    const uniqueAssignees = new Map()

    tasks.forEach((task) => {
      const key = taskAssigneeKey(task)
      if (!uniqueAssignees.has(key)) {
        uniqueAssignees.set(key, {
          id: key,
          name: task.assignee?.name || 'Unassigned',
        })
      }
    })

    return [...uniqueAssignees.values()].sort((left, right) =>
      left.name.localeCompare(right.name),
    )
  }, [tasks])

  const visibleTasksByStatus = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    const visibleTasks = tasks.filter((task) => {
      const matchesSearch =
        !normalizedSearch ||
        `${task.title} ${DOMPurify.sanitize(task.description ?? '', {
          ALLOWED_TAGS: [],
          ALLOWED_ATTR: [],
        })}`
          .toLowerCase()
          .includes(normalizedSearch)
      const matchesPriority =
        priorityFilter === 'All' || task.priority === priorityFilter
      const matchesAssignee =
        assigneeFilter === 'All' || taskAssigneeKey(task) === assigneeFilter

      return matchesSearch && matchesPriority && matchesAssignee
    })

    return columns.reduce((result, column) => {
      const columnTasks = visibleTasks
        .filter((task) => task.status === column.status)
        .slice()

      columnTasks.sort(
        sortByDueDate
          ? (left, right) => dueDateValue(left) - dueDateValue(right) || compareTaskOrder(left, right)
          : compareTaskOrder,
      )
      result[column.status] = columnTasks
      return result
    }, {})
  }, [assigneeFilter, priorityFilter, search, sortByDueDate, tasks])

  async function handleDragEnd(result) {
    const { destination, source, draggableId } = result
    if (!destination || !columns.some((column) => column.status === destination.droppableId)) {
      return
    }

    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return
    }

    const destinationStatus = destination.droppableId
    const targetTasks = tasks
      .filter(
        (task) =>
          task.status === destinationStatus &&
          task.id !== draggableId,
      )
      .slice()
      .sort(compareTaskOrder)
    const visibleTargetTasks = visibleTasksByStatus[destinationStatus].filter(
      (task) => task.id !== draggableId,
    )
    const order = getDropOrder(
      targetTasks,
      visibleTargetTasks,
      destination.index,
    )

    setBoardError('')
    try {
      await dispatch(moveTask({
        id: draggableId,
        status: destinationStatus,
        order,
      })).unwrap()
    } catch (error) {
      setBoardError(typeof error === 'string' ? error : 'Unable to move this task. Please retry.')
    }
  }

  return (
    <section className="page-section kanban-page">
      <div className="page-heading kanban-page-heading">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2>Kanban Board</h2>
          <p className="page-description">
            Organize work, track progress, and move tasks through your workflow.
          </p>
        </div>
        <span className="kanban-task-total">
          <ListFilter aria-hidden="true" size={15} />
          {tasks.length} tasks
        </span>
      </div>

      <div aria-label="Task filters" className="kanban-toolbar">
        <label className="kanban-search">
          <Search aria-hidden="true" size={16} />
          <input
            aria-label="Search board tasks"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks..."
            type="search"
            value={search}
          />
        </label>
        <label className="kanban-filter">
          <span>Priority</span>
          <select
            aria-label="Filter by priority"
            onChange={(event) => setPriorityFilter(event.target.value)}
            value={priorityFilter}
          >
            <option>All</option>
            <option>Urgent</option>
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>
        </label>
        <label className="kanban-filter kanban-assignee-filter">
          <span>Assignee</span>
          <select
            aria-label="Filter by assignee"
            onChange={(event) => setAssigneeFilter(event.target.value)}
            value={assigneeFilter}
          >
            <option value="All">All assignees</option>
            {assignees.map((assignee) => (
              <option key={assignee.id} value={assignee.id}>
                {assignee.name}
              </option>
            ))}
          </select>
        </label>
        <label className="kanban-filter kanban-sort-filter">
          <span>Sort</span>
          <select
            aria-label="Sort tasks"
            onChange={(event) => setSortByDueDate(event.target.value === 'dueDate')}
            value={sortByDueDate ? 'dueDate' : 'manual'}
          >
            <option value="manual">Manual order</option>
            <option value="dueDate">Due date (soonest)</option>
          </select>
        </label>
        <span className="kanban-filter-icon" aria-hidden="true">
          <SlidersHorizontal size={15} />
        </span>
      </div>

      {sortByDueDate && (
        <p className="kanban-sort-note">
          Dragging is paused while tasks are sorted by due date. Switch to Manual order to rearrange them.
        </p>
      )}
      {boardError && <p className="form-submit-error" role="alert">{boardError}</p>}

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="kanban-board-scroll">
          <div className="kanban-columns">
            {columns.map((column) => {
              const columnTasks = visibleTasksByStatus[column.status]
              const hasColumnTasks = tasks.some(
                (task) => task.status === column.status,
              )

              return (
                <KanbanColumn
                  column={column}
                  emptyMessage={
                    hasColumnTasks
                      ? 'No tasks match these filters.'
                      : 'No tasks in this column yet.'
                  }
                  isDragDisabled={sortByDueDate}
                  key={column.status}
                  onCreateTask={setCreateTaskStatus}
                  onTaskClick={setViewingTaskId}
                  tasks={columnTasks}
                />
              )
            })}
          </div>
        </div>
      </DragDropContext>

      {(createTaskStatus || editingTask || viewingTask || deletingTask) && (
        <Suspense fallback={<div className="dialog-loading" role="status">Loading task details...</div>}>
          {createTaskStatus && (
            <TaskModal
              initialStatus={createTaskStatus}
              key={createTaskStatus}
              onClose={() => setCreateTaskStatus(null)}
            />
          )}
          {editingTask && (
            <TaskModal
              key={editingTask.id}
              onClose={() => setEditingTaskId(null)}
              task={editingTask}
            />
          )}
          {viewingTask && (
            <TaskDetailsModal
              onClose={() => setViewingTaskId(null)}
              onDelete={() => {
                setDeletingTaskId(viewingTask.id)
                setViewingTaskId(null)
              }}
              onEdit={() => {
                setEditingTaskId(viewingTask.id)
                setViewingTaskId(null)
              }}
              task={viewingTask}
            />
          )}
          {deletingTask && (
            <DeleteTaskDialog
              onClose={() => setDeletingTaskId(null)}
              taskId={deletingTask.id}
              taskTitle={deletingTask.title}
            />
          )}
        </Suspense>
      )}
    </section>
  )
}
