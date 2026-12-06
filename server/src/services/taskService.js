import { randomUUID } from 'node:crypto'
import { AppError, badRequest, forbidden, notFound } from '../utils/AppError.js'
import { requireWorkspaceMember } from './workspaceService.js'

const taskInclude = {
  assignee: { select: { id: true, name: true, email: true } },
  subtasks: { orderBy: { order: 'asc' } },
  comments: {
    orderBy: { createdAt: 'asc' },
    include: { author: { select: { id: true, name: true, email: true } } },
  },
}

export async function listTasks(prisma, workspaceId, userId, filters = {}) {
  await requireWorkspaceMember(prisma, workspaceId, userId)
  const where = { workspaceId }
  if (filters.status) where.status = filters.status
  if (filters.priority) where.priority = filters.priority
  if (filters.assigneeId) where.assigneeId = filters.assigneeId
  if (filters.dueFrom || filters.dueTo) {
    where.dueDate = {}
    if (filters.dueFrom) where.dueDate.gte = dateAtUtc(filters.dueFrom)
    if (filters.dueTo) where.dueDate.lte = dateAtUtc(filters.dueTo)
  }
  if (filters.search?.trim()) {
    where.OR = [
      { title: { contains: filters.search.trim(), mode: 'insensitive' } },
      { description: { contains: filters.search.trim(), mode: 'insensitive' } },
    ]
  }
  let tasks = await prisma.task.findMany({
    where,
    include: taskInclude,
    orderBy: [{ status: 'asc' }, { order: 'asc' }],
  })
  if (filters.sort === 'createdAt') {
    tasks.sort((a, b) => b.createdAt - a.createdAt)
  } else if (filters.sort === 'dueDate') {
    tasks.sort((a, b) => (a.dueDate ?? new Date(8640000000000000)) -
      (b.dueDate ?? new Date(8640000000000000)))
  } else if (filters.sort === 'priority') {
    const weights = { Urgent: 0, High: 1, Medium: 2, Low: 3 }
    tasks.sort((a, b) => weights[a.priority] - weights[b.priority])
  }
  return tasks.map(serializeTask)
}

export async function getTask(prisma, taskId, userId) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: taskInclude,
  })
  if (!task) throw notFound('Task was not found.')
  await requireWorkspaceMember(prisma, task.workspaceId, userId)
  return serializeTask(task)
}

export async function createTask(prisma, io, workspaceId, userId, input) {
  await requireWorkspaceMember(prisma, workspaceId, userId)
  await validateAssignee(prisma, workspaceId, input.assigneeId)
  const created = await serializable(prisma, async (tx) => {
    await lockBuckets(tx, workspaceId, [input.status])
    const count = await tx.task.count({ where: { workspaceId, status: input.status } })
    const task = await tx.task.create({
      data: {
        workspaceId,
        creatorId: userId,
        title: input.title,
        description: input.description ?? '',
        status: input.status,
        priority: input.priority,
        dueDate: input.dueDate ? dateAtUtc(input.dueDate) : null,
        assigneeId: input.assigneeId ?? null,
        completedAt: input.status === 'Done' ? new Date() : null,
        order: count,
        subtasks: {
          create: input.subtasks.map((subtask, index) => ({
            title: subtask.title,
            completed: subtask.completed ?? false,
            order: index,
          })),
        },
      },
      include: taskInclude,
    })
    await reorderBucket(tx, workspaceId, input.status, task.id, input.order ?? count)
    const result = await tx.task.findUnique({ where: { id: task.id }, include: taskInclude })
    const activity = await logActivity(tx, workspaceId, result.id, userId, 'task_created', result.title)
    await notifyWorkspace(tx, workspaceId, userId, result.id, 'task_created', 'A task was created.')
    return { task: result, eventId: activity.id }
  })
  const task = serializeTask(created.task)
  emitTask(io, 'task_created', workspaceId, userId, task, created.eventId)
  return task
}

export async function updateTask(prisma, io, taskId, userId, input) {
  const updated = await serializable(prisma, async (tx) => {
    const current = await tx.task.findUnique({ where: { id: taskId } })
    if (!current) throw notFound('Task was not found.')
    await requireWorkspaceMember(tx, current.workspaceId, userId)
    if (Object.hasOwn(input, 'assigneeId')) {
      await validateAssignee(tx, current.workspaceId, input.assigneeId)
    }

    const oldStatus = current.status
    const newStatus = input.status ?? oldStatus
    const moved = newStatus !== oldStatus || Object.hasOwn(input, 'order')
    if (moved) await lockBuckets(tx, current.workspaceId, [oldStatus, newStatus])

    const data = {}
    for (const field of ['title', 'description', 'priority', 'assigneeId']) {
      if (Object.hasOwn(input, field)) data[field] = input[field]
    }
    if (Object.hasOwn(input, 'dueDate')) {
      data.dueDate = input.dueDate ? dateAtUtc(input.dueDate) : null
    }
    if (newStatus !== oldStatus) {
      data.status = newStatus
      data.completedAt = newStatus === 'Done' ? new Date() : null
    }
    if (moved) data.updatedAt = new Date()
    await tx.task.update({ where: { id: taskId }, data })

    if (moved) {
      const desiredOrder = input.order ?? current.order
      await reorderBucket(tx, current.workspaceId, newStatus, taskId, desiredOrder)
      if (oldStatus !== newStatus) {
        await reorderBucket(tx, current.workspaceId, oldStatus, null, null)
      }
    }
    const result = await tx.task.findUnique({ where: { id: taskId }, include: taskInclude })
    const eventType = moved ? 'task_moved' : 'task_updated'
    const activity = await logActivity(tx, current.workspaceId, taskId, userId, eventType, result.title)
    await notifyWorkspace(tx, current.workspaceId, userId, taskId, eventType, 'A task was updated.')
    return { task: result, eventId: activity.id }
  })
  const task = serializeTask(updated.task)
  emitTask(io, 'task_updated', task.workspaceId, userId, task, updated.eventId)
  return task
}

export async function deleteTask(prisma, io, taskId, userId) {
  const deleted = await serializable(prisma, async (tx) => {
    const task = await tx.task.findUnique({ where: { id: taskId }, include: taskInclude })
    if (!task) throw notFound('Task was not found.')
    const member = await requireWorkspaceMember(tx, task.workspaceId, userId)
    if (member.role !== 'ADMIN') throw forbidden('Workspace Admin access is required to delete tasks.')
    await lockBuckets(tx, task.workspaceId, [task.status])
    const activity = await logActivity(tx, task.workspaceId, task.id, userId, 'task_deleted', task.title)
    await notifyWorkspace(tx, task.workspaceId, userId, task.id, 'task_deleted', 'A task was deleted.')
    await tx.task.delete({ where: { id: taskId } })
    await reorderBucket(tx, task.workspaceId, task.status, null, null)
    return { workspaceId: task.workspaceId, task: serializeTask(task), eventId: activity.id }
  })
  emitTask(io, 'task_deleted', deleted.workspaceId, userId, deleted.task, deleted.eventId)
  return { id: taskId }
}

export async function createSubtask(prisma, io, taskId, userId, input) {
  const result = await prisma.$transaction(async (tx) => {
    const task = await requireTask(tx, taskId, userId)
    const order = await tx.subtask.count({ where: { taskId } })
    const subtask = await tx.subtask.create({
      data: { taskId, title: input.title, completed: input.completed ?? false, order },
    })
    await tx.task.update({ where: { id: taskId }, data: { updatedAt: new Date() } })
    const activity = await logActivity(tx, task.workspaceId, taskId, userId, 'task_updated', task.title)
    await notifyWorkspace(tx, task.workspaceId, userId, taskId, 'task_updated', 'A task checklist was updated.')
    return { task, subtask, eventId: activity.id }
  })
  const task = await getTask(prisma, taskId, userId)
  emitTask(io, 'task_updated', result.task.workspaceId, userId, task, result.eventId)
  return serializeSubtask(result.subtask)
}

export async function updateSubtask(prisma, io, subtaskId, userId, input) {
  const result = await prisma.$transaction(async (tx) => {
    const subtask = await tx.subtask.findUnique({ where: { id: subtaskId }, include: { task: true } })
    if (!subtask) throw notFound('Checklist item was not found.')
    await requireWorkspaceMember(tx, subtask.task.workspaceId, userId)
    const updated = await tx.subtask.update({ where: { id: subtaskId }, data: input })
    await tx.task.update({ where: { id: subtask.taskId }, data: { updatedAt: new Date() } })
    const activity = await logActivity(tx, subtask.task.workspaceId, subtask.taskId, userId, 'task_updated', subtask.task.title)
    await notifyWorkspace(tx, subtask.task.workspaceId, userId, subtask.taskId, 'task_updated', 'A task checklist was updated.')
    return { updated, task: subtask.task, eventId: activity.id }
  })
  const task = await getTask(prisma, result.task.id, userId)
  emitTask(io, 'task_updated', result.task.workspaceId, userId, task, result.eventId)
  return serializeSubtask(result.updated)
}

export async function deleteSubtask(prisma, io, subtaskId, userId) {
  const result = await prisma.$transaction(async (tx) => {
    const subtask = await tx.subtask.findUnique({ where: { id: subtaskId }, include: { task: true } })
    if (!subtask) throw notFound('Checklist item was not found.')
    await requireWorkspaceMember(tx, subtask.task.workspaceId, userId)
    await tx.subtask.delete({ where: { id: subtaskId } })
    const rows = await tx.subtask.findMany({ where: { taskId: subtask.taskId }, orderBy: { order: 'asc' } })
    await Promise.all(rows.map((row, index) =>
      tx.subtask.update({ where: { id: row.id }, data: { order: index } }),
    ))
    await tx.task.update({ where: { id: subtask.taskId }, data: { updatedAt: new Date() } })
    const activity = await logActivity(tx, subtask.task.workspaceId, subtask.taskId, userId, 'task_updated', subtask.task.title)
    await notifyWorkspace(tx, subtask.task.workspaceId, userId, subtask.taskId, 'task_updated', 'A task checklist was updated.')
    return { task: subtask.task, eventId: activity.id }
  })
  const task = await getTask(prisma, result.task.id, userId)
  emitTask(io, 'task_updated', result.task.workspaceId, userId, task, result.eventId)
}

export async function createComment(prisma, io, taskId, userId, content) {
  const result = await prisma.$transaction(async (tx) => {
    const task = await requireTask(tx, taskId, userId)
    const comment = await tx.comment.create({
      data: { taskId, authorId: userId, content },
      include: { author: { select: { id: true, name: true, email: true } } },
    })
    await tx.task.update({ where: { id: taskId }, data: { updatedAt: new Date() } })
    const activity = await logActivity(tx, task.workspaceId, taskId, userId, 'task_updated', task.title)
    await notifyWorkspace(tx, task.workspaceId, userId, taskId, 'task_updated', 'A task comment was added.')
    return { task, comment, eventId: activity.id }
  })
  emitTask(io, 'task_updated', result.task.workspaceId, userId, await getTask(prisma, taskId, userId), result.eventId)
  return serializeComment(result.comment)
}

export async function updateComment(prisma, io, commentId, userId, content) {
  const result = await prisma.$transaction(async (tx) => {
    const comment = await tx.comment.findUnique({ where: { id: commentId }, include: { task: true } })
    if (!comment) throw notFound('Comment was not found.')
    const member = await requireWorkspaceMember(tx, comment.task.workspaceId, userId)
    if (comment.authorId !== userId && member.role !== 'ADMIN') {
      throw forbidden('Only the comment author or a workspace Admin can edit this comment.')
    }
    const updated = await tx.comment.update({
      where: { id: commentId },
      data: { content },
      include: { author: { select: { id: true, name: true, email: true } } },
    })
    await tx.task.update({ where: { id: comment.taskId }, data: { updatedAt: new Date() } })
    const activity = await logActivity(tx, comment.task.workspaceId, comment.taskId, userId, 'task_updated', comment.task.title)
    await notifyWorkspace(tx, comment.task.workspaceId, userId, comment.taskId, 'task_updated', 'A task comment was edited.')
    return { updated, task: comment.task, eventId: activity.id }
  })
  emitTask(io, 'task_updated', result.task.workspaceId, userId,
    await getTask(prisma, result.task.id, userId), result.eventId)
  return serializeComment(result.updated)
}

export async function deleteComment(prisma, io, commentId, userId) {
  const result = await prisma.$transaction(async (tx) => {
    const comment = await tx.comment.findUnique({ where: { id: commentId }, include: { task: true } })
    if (!comment) throw notFound('Comment was not found.')
    const member = await requireWorkspaceMember(tx, comment.task.workspaceId, userId)
    if (comment.authorId !== userId && member.role !== 'ADMIN') {
      throw forbidden('Only the comment author or a workspace Admin can delete this comment.')
    }
    await tx.comment.delete({ where: { id: commentId } })
    await tx.task.update({ where: { id: comment.taskId }, data: { updatedAt: new Date() } })
    const activity = await logActivity(tx, comment.task.workspaceId, comment.taskId, userId, 'task_updated', comment.task.title)
    await notifyWorkspace(tx, comment.task.workspaceId, userId, comment.taskId, 'task_updated', 'A task comment was deleted.')
    return { task: comment.task, eventId: activity.id }
  })
  emitTask(io, 'task_updated', result.task.workspaceId, userId,
    await getTask(prisma, result.task.id, userId), result.eventId)
}

export async function getDashboard(prisma, workspaceId, userId) {
  await requireWorkspaceMember(prisma, workspaceId, userId)
  const today = utcToday()
  const [total, completed, pending, processing, overdue] = await Promise.all([
    prisma.task.count({ where: { workspaceId } }),
    prisma.task.count({ where: { workspaceId, status: 'Done' } }),
    prisma.task.count({ where: { workspaceId, status: 'Pending' } }),
    prisma.task.count({ where: { workspaceId, status: 'Processing' } }),
    prisma.task.count({
      where: { workspaceId, status: { not: 'Done' }, dueDate: { lt: today } },
    }),
  ])
  return {
    totalTasks: total,
    completedTasks: completed,
    pendingTasks: pending,
    inProgressTasks: processing,
    overdueTasks: overdue,
    completionPercentage: total ? completed * 100 / total : 0,
  }
}

export async function getAnalytics(prisma, workspaceId, userId, range = '30') {
  await requireWorkspaceMember(prisma, workspaceId, userId)
  const [stats, tasks, completed] = await Promise.all([
    getDashboard(prisma, workspaceId, userId),
    prisma.task.findMany({
      where: { workspaceId },
      include: { assignee: { select: { name: true } } },
    }),
    prisma.task.findMany({
      where: { workspaceId, status: 'Done', completedAt: { not: null } },
      select: { completedAt: true },
    }),
  ])
  const today = utcToday()
  const days = range === 'all' ? null : [7, 30, 90].includes(Number(range)) ? Number(range) : 30
  const completedDates = completed
    .map(({ completedAt }) => new Date(completedAt.toISOString().slice(0, 10) + 'T00:00:00.000Z'))
    .filter((date) => date <= today)
  const start = days
    ? new Date(today.getTime() - (days - 1) * 86400000)
    : completedDates.length
      ? new Date(Math.min(...completedDates.map((date) => date.getTime())))
      : today
  const byDate = new Map()
  completedDates.forEach((date) => {
    if (date >= start) {
      const key = date.toISOString().slice(0, 10)
      byDate.set(key, (byDate.get(key) ?? 0) + 1)
    }
  })
  const completionSeries = []
  for (const day = new Date(start); day <= today; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10)
    completionSeries.push({ date, count: byDate.get(date) ?? 0 })
  }
  const assigneeCounts = new Map()
  const priorityCounts = new Map()
  for (const task of tasks) {
    const assignee = task.assignee?.name ?? 'Unassigned'
    assigneeCounts.set(assignee, (assigneeCounts.get(assignee) ?? 0) + 1)
    priorityCounts.set(task.priority, (priorityCounts.get(task.priority) ?? 0) + 1)
  }
  return {
    ...stats,
    completionSeries,
    assigneeDistribution: [...assigneeCounts].map(([name, value]) => ({ name, value })),
    priorityDistribution: [...priorityCounts].map(([name, value]) => ({ name, value })),
  }
}

export async function getActivity(prisma, workspaceId, userId) {
  await requireWorkspaceMember(prisma, workspaceId, userId)
  return prisma.activityLog.findMany({
    where: { workspaceId },
    include: { user: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 30,
  })
}

async function requireTask(tx, taskId, userId) {
  const task = await tx.task.findUnique({ where: { id: taskId } })
  if (!task) throw notFound('Task was not found.')
  await requireWorkspaceMember(tx, task.workspaceId, userId)
  return task
}

async function validateAssignee(prisma, workspaceId, assigneeId) {
  if (!assigneeId) return
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: assigneeId } },
  })
  if (!member) throw badRequest('Assignee must be a member of this workspace.')
}

async function lockBuckets(tx, workspaceId, statuses) {
  for (const status of [...new Set(statuses)].sort()) {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${workspaceId}), hashtext(${status}))::text`
  }
}

async function reorderBucket(tx, workspaceId, status, taskId, requestedOrder) {
  const tasks = await tx.task.findMany({
    where: { workspaceId, status },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
  })
  const moving = taskId ? tasks.find((task) => task.id === taskId) : null
  const ordered = tasks.filter((task) => task.id !== taskId)
  if (moving) {
    const index = Math.max(0, Math.min(requestedOrder ?? ordered.length, ordered.length))
    ordered.splice(index, 0, moving)
  }
  await Promise.all(ordered.map((task, index) =>
    task.order === index
      ? Promise.resolve()
      : tx.task.update({ where: { id: task.id }, data: { order: index } }),
  ))
}

async function logActivity(tx, workspaceId, taskId, userId, type, taskTitle) {
  return tx.activityLog.create({
    data: { workspaceId, taskId, userId, type, taskTitle },
  })
}

async function notifyWorkspace(tx, workspaceId, actorId, taskId, type, message) {
  const members = await tx.workspaceMember.findMany({
    where: {
      workspaceId,
      userId: { not: actorId },
      user: { inAppNotifications: true },
    },
    select: { userId: true },
  })
  if (members.length) {
    await tx.notification.createMany({
      data: members.map(({ userId }) => ({ userId, workspaceId, taskId, type, message })),
    })
  }
}

function emitTask(io, type, workspaceId, actorId, task, eventId = randomUUID()) {
  io?.to(`workspace:${workspaceId}`).emit(type, {
    id: eventId,
    type,
    workspaceId,
    actorId,
    taskId: task.id,
    taskTitle: task.title,
    task,
    occurredAt: new Date().toISOString(),
  })
}

function serializeTask(task) {
  return {
    ...task,
    assignee: task.assignee
      ? { ...task.assignee, avatar: '' }
      : { id: '', name: 'Unassigned', avatar: '' },
    subtasks: (task.subtasks ?? []).map(serializeSubtask),
    comments: (task.comments ?? []).map(serializeComment),
  }
}

function serializeSubtask(subtask) {
  return {
    id: subtask.id,
    title: subtask.title,
    completed: subtask.completed,
    order: subtask.order,
    createdAt: subtask.createdAt,
    updatedAt: subtask.updatedAt,
  }
}

function serializeComment(comment) {
  const { author } = comment
  return {
    id: comment.id,
    content: comment.content,
    author: author ? { id: author.id, name: author.name, avatar: '' } : null,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  }
}

function dateAtUtc(value) {
  if (value instanceof Date) return value
  return new Date(`${value}T00:00:00.000Z`)
}

function utcToday() {
  const now = new Date()
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

async function serializable(prisma, callback) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(callback, { isolationLevel: 'Serializable' })
    } catch (error) {
      if (error.code !== 'P2034' || attempt === 2) {
        if (error.code === 'P2034') {
          throw new AppError(409, 'ORDER_CONFLICT', 'Task ordering changed concurrently. Retry the move.')
        }
        throw error
      }
    }
  }
  throw new AppError(409, 'ORDER_CONFLICT', 'Task ordering could not be updated.')
}
