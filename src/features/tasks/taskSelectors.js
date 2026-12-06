import { createSelector } from '@reduxjs/toolkit'
import { selectSelectedWorkspaceId } from '../workspaces/workspaceSlice.js'

export const selectAllTasks = (state) => state.tasks ?? []

export const selectTasks = createSelector(
  [selectAllTasks, selectSelectedWorkspaceId],
  (tasks, workspaceId) =>
    tasks.filter((task) => task.workspaceId === workspaceId),
)

export const selectTaskById = createSelector(
  [selectTasks, (_state, taskId) => taskId],
  (tasks, taskId) => tasks.find((task) => task.id === taskId),
)

export const selectTasksByStatus = createSelector(
  [selectTasks, (_state, status) => status],
  (tasks, status) =>
    tasks
      .filter((task) => task.status === status)
      .slice()
      .sort((left, right) => left.order - right.order),
)

export const selectTasksByPriority = createSelector(
  [selectTasks, (_state, priority) => priority],
  (tasks, priority) => tasks.filter((task) => task.priority === priority),
)

export const selectTaskStats = createSelector([selectTasks], (tasks) => {
  const completedTasks = tasks.filter((task) => task.status === 'Done').length
  const pendingTasks = tasks.filter((task) => task.status === 'Pending').length
  const inProgressTasks = tasks.filter(
    (task) => task.status === 'Processing',
  ).length

  return {
    totalTasks: tasks.length,
    completedTasks,
    pendingTasks,
    inProgressTasks,
    completionPercentage: tasks.length
      ? (completedTasks / tasks.length) * 100
      : 0,
  }
})

export const selectDashboardStats = createSelector(
  [selectTaskStats],
  ({ totalTasks, completedTasks, pendingTasks, inProgressTasks, completionPercentage }) => ({
    total: totalTasks,
    completed: completedTasks,
    pending: pendingTasks,
    inProgress: inProgressTasks,
    completionPercentage,
  }),
)

function getTaskTimestamp(task) {
  const value = task.updatedAt || task.createdAt
  const timestamp = value ? new Date(value).getTime() : Number.NaN
  return Number.isNaN(timestamp) ? null : timestamp
}

export const selectRecentTasks = createSelector([selectTasks], (tasks) =>
  tasks
    .map((task, index) => ({ task, index, timestamp: getTaskTimestamp(task) }))
    .sort((left, right) => {
      if (left.timestamp === null && right.timestamp === null) {
        return left.index - right.index
      }

      if (left.timestamp === null) return 1
      if (right.timestamp === null) return -1
      return right.timestamp - left.timestamp
    })
    .slice(0, 5)
    .map(({ task }) => task),
)

function getDueDate(task) {
  if (!task.dueDate) return null

  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
      ? new Date(`${task.dueDate}T00:00:00`)
      : new Date(task.dueDate)

  if (Number.isNaN(date.getTime())) return null
  date.setHours(0, 0, 0, 0)
  return date
}

function startOfToday() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return today
}

export function getTaskDueDateStatus(task, now = new Date()) {
  if (!task.dueDate || task.status === 'Done') return 'normal'

  const dueDate = getDueDate(task)
  if (!dueDate) return 'normal'

  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  if (dueDate < today) return 'overdue'

  const soonestDueDate = new Date(today)
  soonestDueDate.setDate(soonestDueDate.getDate() + 7)
  return dueDate <= soonestDueDate ? 'due-soon' : 'normal'
}

export const selectUpcomingDeadlines = createSelector([selectTasks], (tasks) => {
  const today = startOfToday()
  const lastUpcomingDay = new Date(today)
  lastUpcomingDay.setDate(lastUpcomingDay.getDate() + 7)

  return tasks
    .map((task) => ({ task, dueDate: getDueDate(task) }))
    .filter(
      ({ task, dueDate }) =>
        task.status !== 'Done' &&
        dueDate &&
        dueDate >= today &&
        dueDate <= lastUpcomingDay,
    )
    .sort((left, right) => left.dueDate - right.dueDate)
    .map(({ task }) => task)
})

export const selectOverdueTasks = createSelector([selectTasks], (tasks) => {
  const today = startOfToday()

  return tasks
    .map((task) => ({ task, dueDate: getDueDate(task) }))
    .filter(
      ({ task, dueDate }) =>
        task.status !== 'Done' && dueDate && dueDate < today,
    )
    .sort((left, right) => left.dueDate - right.dueDate)
    .map(({ task }) => task)
})

function getCompletionDay(value) {
  if (typeof value !== 'string' || !value.trim()) return null

  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value)
  if (Number.isNaN(date.getTime())) return null

  date.setHours(0, 0, 0, 0)
  return date
}

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function buildTaskCompletionSeries(tasks, range = '30', now = new Date()) {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)

  const completedDays = tasks
    .filter((task) => task.status === 'Done')
    .map((task) => getCompletionDay(task.completedAt))
    .filter((date) => date && date <= today)

  if (range === 'all' && completedDays.length === 0) return []

  let startDate
  if (range === 'all') {
    startDate = new Date(
      Math.min(...completedDays.map((date) => date.getTime())),
    )
  } else {
    const requestedDays = Number(range)
    const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 30
    startDate = new Date(today)
    startDate.setDate(startDate.getDate() - days + 1)
  }

  const dailyCounts = new Map()
  completedDays.forEach((date) => {
    if (date >= startDate) {
      const key = dateKey(date)
      dailyCounts.set(key, (dailyCounts.get(key) ?? 0) + 1)
    }
  })

  const series = []
  for (
    const date = new Date(startDate);
    date <= today;
    date.setDate(date.getDate() + 1)
  ) {
    const key = dateKey(date)
    series.push({ date: key, count: dailyCounts.get(key) ?? 0 })
  }

  return series
}

export function buildAssigneeDistribution(tasks) {
  const groups = new Map()

  tasks.forEach((task) => {
    const assignee = task.assignee
    const displayName =
      typeof assignee?.name === 'string' &&
      assignee.name.trim() &&
      assignee.name.trim().toLowerCase() !== 'unassigned'
        ? assignee.name.trim()
        : 'Unassigned'
    const id =
      typeof assignee?.id === 'string' ? assignee.id.trim() : ''
    const key = id || `name:${displayName.toLowerCase()}`
    const group = groups.get(key) ?? { name: displayName, value: 0 }
    group.value += 1
    groups.set(key, group)
  })

  return [...groups.values()].sort((left, right) =>
    left.name.localeCompare(right.name),
  )
}
