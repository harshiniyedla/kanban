import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.js'
import { createAccessToken } from '../utils/jwt.js'
import {
  createComment,
  createSubtask,
  createTask,
  deleteComment,
  deleteSubtask,
  deleteTask,
  getAnalytics,
  listTasks,
  updateComment,
  updateSubtask,
  updateTask,
} from '../services/taskService.js'

const config = {
  jwtSecret: 'test-secret-with-more-than-thirty-two-bytes',
  jwtExpiresIn: '1h',
  clientOrigin: 'http://localhost:5173',
  invitationBaseUrl: 'http://localhost:5173/register',
}

function makeAuthPrisma() {
  const users = new Map()
  const findUser = ({ where }) => users.get(where.email) ??
    [...users.values()].find((user) => user.id === where.id) ?? null
  const selected = (user, select) => select
    ? Object.fromEntries(Object.keys(select).filter((key) => select[key]).map((key) => [key, user[key]]))
    : user

  const prisma = {
    user: {
      findUnique: vi.fn(async (args) => findUser(args)),
      create: vi.fn(async ({ data, select }) => {
        const user = { id: randomUUID(), ...data, createdAt: new Date(), updatedAt: new Date() }
        users.set(user.email, user)
        return selected(user, select)
      }),
    },
    workspace: { create: vi.fn(async ({ data }) => ({ id: randomUUID(), ...data })) },
    workspaceMember: { create: vi.fn(async ({ data }) => data) },
    $transaction: vi.fn(async (callback) => callback(prisma)),
  }
  return prisma
}

function makeMemoryTaskPrisma(role = 'ADMIN') {
  const workspaceId = randomUUID()
  const userId = randomUUID()
  const otherWorkspaceId = randomUUID()
  const tasks = []
  const users = new Map([[userId, { id: userId, name: 'Alex Morgan', email: 'alex@example.com' }]])
  const events = []
  const memberFor = (id, actorId) => id === workspaceId && actorId === userId
    ? { role, workspace: { id: workspaceId } }
    : null
  const materialize = (task) => task && ({
    ...task,
    assignee: task.assigneeId ? users.get(task.assigneeId) ?? null : null,
    subtasks: task.subtasks ?? [],
    comments: task.comments ?? [],
  })

  const prisma = {
    task: {
      findUnique: vi.fn(async ({ where }) => materialize(tasks.find((task) => task.id === where.id))),
      findMany: vi.fn(async ({ where = {} } = {}) => tasks
        .filter((task) =>
          (!where.workspaceId || task.workspaceId === where.workspaceId) &&
          (!where.status || (typeof where.status === 'string'
            ? task.status === where.status
            : task.status !== where.status.not)) &&
          (!where.completedAt || (where.completedAt.not === null
            ? task.completedAt !== null
            : true)) &&
          (!where.dueDate || (where.dueDate.lt
            ? task.dueDate && task.dueDate < where.dueDate.lt
            : true)),
        )
        .slice()
        .sort((left, right) => left.order - right.order)
        .map(materialize)),
      count: vi.fn(async ({ where = {} }) => tasks.filter((task) =>
        (!where.workspaceId || task.workspaceId === where.workspaceId) &&
        (!where.status || (typeof where.status === 'string'
          ? task.status === where.status
          : task.status !== where.status.not)) &&
        (!where.dueDate || (where.dueDate.lt
          ? task.dueDate && task.dueDate < where.dueDate.lt
          : true)),
      ).length),
      create: vi.fn(async ({ data }) => {
        const now = new Date()
        const task = {
          ...data,
          id: randomUUID(),
          createdAt: now,
          updatedAt: now,
          subtasks: (data.subtasks?.create ?? []).map((subtask, index) => ({
            ...subtask,
            id: randomUUID(),
            order: index,
            createdAt: now,
            updatedAt: now,
          })),
          comments: [],
        }
        tasks.push(task)
        return materialize(task)
      }),
      update: vi.fn(async ({ where, data }) => {
        const task = tasks.find((item) => item.id === where.id)
        Object.assign(task, data, { updatedAt: data.updatedAt ?? new Date() })
        return materialize(task)
      }),
      delete: vi.fn(async ({ where }) => {
        const index = tasks.findIndex((task) => task.id === where.id)
        return tasks.splice(index, 1)[0]
      }),
    },
    workspaceMember: {
      findUnique: vi.fn(async ({ where }) =>
        memberFor(where.workspaceId_userId.workspaceId, where.workspaceId_userId.userId),
      ),
      findMany: vi.fn(async () => []),
    },
    subtask: {
      count: vi.fn(async ({ where }) =>
        tasks.find((task) => task.id === where.taskId)?.subtasks.length ?? 0,
      ),
      create: vi.fn(async ({ data }) => {
        const task = tasks.find((item) => item.id === data.taskId)
        const subtask = { ...data, id: randomUUID(), createdAt: new Date(), updatedAt: new Date() }
        task.subtasks.push(subtask)
        return subtask
      }),
      findUnique: vi.fn(async ({ where }) => {
        const task = tasks.find((item) => item.subtasks.some((subtask) => subtask.id === where.id))
        const subtask = task?.subtasks.find((item) => item.id === where.id)
        return subtask ? { ...subtask, task: materialize(task) } : null
      }),
      findMany: vi.fn(async ({ where }) =>
        tasks.find((item) => item.id === where.taskId)?.subtasks ?? [],
      ),
      update: vi.fn(async ({ where, data }) => {
        const subtask = tasks.flatMap((task) => task.subtasks).find((item) => item.id === where.id)
        Object.assign(subtask, data)
        return subtask
      }),
      delete: vi.fn(async ({ where }) => {
        for (const task of tasks) {
          const index = task.subtasks.findIndex((item) => item.id === where.id)
          if (index >= 0) return task.subtasks.splice(index, 1)[0]
        }
      }),
    },
    comment: {
      create: vi.fn(async ({ data }) => {
        const task = tasks.find((item) => item.id === data.taskId)
        const comment = { ...data, id: randomUUID(), createdAt: new Date(), updatedAt: new Date() }
        task.comments.push(comment)
        return { ...comment, author: users.get(data.authorId) }
      }),
      findUnique: vi.fn(async ({ where }) => {
        const task = tasks.find((item) => item.comments.some((comment) => comment.id === where.id))
        const comment = task?.comments.find((item) => item.id === where.id)
        return comment ? { ...comment, task: materialize(task) } : null
      }),
      update: vi.fn(async ({ where, data }) => {
        const task = tasks.find((item) => item.comments.some((comment) => comment.id === where.id))
        const comment = task.comments.find((item) => item.id === where.id)
        Object.assign(comment, data, { updatedAt: new Date() })
        return { ...comment, author: users.get(comment.authorId) }
      }),
      delete: vi.fn(async ({ where }) => {
        for (const task of tasks) {
          const index = task.comments.findIndex((item) => item.id === where.id)
          if (index >= 0) return task.comments.splice(index, 1)[0]
        }
      }),
    },
    activityLog: {
      create: vi.fn(async ({ data }) => {
        const record = { id: randomUUID(), ...data, createdAt: new Date() }
        events.push(record)
        return record
      }),
    },
    notification: { createMany: vi.fn(async () => ({ count: 0 })) },
    $queryRaw: vi.fn(async () => []),
    $transaction: vi.fn(async (callback) => callback(prisma)),
  }
  return { prisma, workspaceId, userId, otherWorkspaceId, tasks, events, users }
}

describe('authentication API', () => {
  it('registers a user, hashes the password, creates a workspace and returns a JWT', async () => {
    const prisma = makeAuthPrisma()
    const app = createApp({ prisma, config })
    const response = await request(app).post('/api/auth/register').send({
      name: 'Jordan Lee',
      email: 'Jordan@example.com',
      password: 'a-unique-password',
    })

    expect(response.status).toBe(201)
    expect(response.body.data.accessToken).toBeTruthy()
    expect(response.body.data.user.email).toBe('jordan@example.com')
    expect(response.body.data.user.passwordHash).toBeUndefined()
    const user = await prisma.user.findUnique({ where: { email: 'jordan@example.com' } })
    expect(await bcrypt.compare('a-unique-password', user.passwordHash)).toBe(true)
    expect(prisma.workspace.create).toHaveBeenCalledOnce()
    expect(prisma.workspaceMember.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ userId: user.id, role: 'ADMIN' }),
    })
  })

  it('rejects duplicate registrations and invalid credentials', async () => {
    const prisma = makeAuthPrisma()
    const app = createApp({ prisma, config })
    const credentials = { name: 'Demo User', email: 'demo@example.com', password: 'a-unique-password' }
    await request(app).post('/api/auth/register').send(credentials)

    const duplicate = await request(app).post('/api/auth/register').send(credentials)
    const invalidLogin = await request(app).post('/api/auth/login').send({
      email: credentials.email,
      password: 'not-the-password',
    })
    expect(duplicate.status).toBe(409)
    expect(invalidLogin.status).toBe(401)
  })

  it('protects the current-user endpoint and excludes password hashes', async () => {
    const prisma = makeAuthPrisma()
    const passwordHash = await bcrypt.hash('a-unique-password', 4)
    const user = {
      id: randomUUID(),
      name: 'Taylor Smith',
      email: 'taylor@example.com',
      passwordHash,
      emailNotifications: true,
      inAppNotifications: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    prisma.user.findUnique.mockImplementation(async ({ where, select }) =>
      where.email === user.email || where.id === user.id
        ? Object.fromEntries(Object.keys(select ?? user).map((key) => [key, user[key]]))
        : null,
    )
    const app = createApp({ prisma, config })
    const unauthorized = await request(app).get('/api/auth/me')
    const token = createAccessToken(user, config.jwtSecret, config.jwtExpiresIn)
    const authorized = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)

    expect(unauthorized.status).toBe(401)
    expect(authorized.status).toBe(200)
    expect(authorized.body.data.passwordHash).toBeUndefined()
  })
})

describe('task service isolation and ordering', () => {
  it('persists status changes and keeps order contiguous across columns', async () => {
    const { prisma, workspaceId, userId } = makeMemoryTaskPrisma()
    const first = await createTask(prisma, null, workspaceId, userId, {
      title: 'First task',
      description: '',
      status: 'Pending',
      priority: 'High',
      subtasks: [],
    })
    const second = await createTask(prisma, null, workspaceId, userId, {
      title: 'Second task',
      description: '',
      status: 'Pending',
      priority: 'Low',
      subtasks: [],
    })

    const moved = await updateTask(prisma, null, first.id, userId, {
      status: 'Processing',
      order: 0,
    })
    const pending = await listTasks(prisma, workspaceId, userId, { status: 'Pending' })
    const processing = await listTasks(prisma, workspaceId, userId, { status: 'Processing' })

    expect(moved.status).toBe('Processing')
    expect(moved.completedAt).toBeNull()
    expect(pending.map(({ id, order }) => [id, order])).toEqual([[second.id, 0]])
    expect(processing.map(({ id, order }) => [id, order])).toEqual([[first.id, 0]])
    expect(prisma.$queryRaw).toHaveBeenCalled()
  })

  it('prevents a Member from deleting a task and hides tasks in another workspace', async () => {
    const { prisma, workspaceId, userId, otherWorkspaceId } = makeMemoryTaskPrisma('MEMBER')
    const task = await createTask(prisma, null, workspaceId, userId, {
      title: 'Member task',
      description: '',
      status: 'Pending',
      priority: 'Medium',
      subtasks: [],
    })

    await expect(deleteTask(prisma, null, task.id, userId)).rejects.toMatchObject({ status: 403 })
    prisma.workspaceMember.findUnique.mockResolvedValue(null)
    await expect(listTasks(prisma, otherWorkspaceId, userId)).rejects.toMatchObject({ status: 404 })
    expect(prisma.task.delete).not.toHaveBeenCalled()
  })

  it('persists subtask and comment changes with the authenticated author', async () => {
    const { prisma, workspaceId, userId } = makeMemoryTaskPrisma()
    const task = await createTask(prisma, null, workspaceId, userId, {
      title: 'Advanced task',
      description: '',
      status: 'Pending',
      priority: 'High',
      subtasks: [],
    })

    const subtask = await createSubtask(prisma, null, task.id, userId, { title: 'Draft outline' })
    const updatedSubtask = await updateSubtask(prisma, null, subtask.id, userId, {
      title: 'Review outline',
      completed: true,
    })
    const comment = await createComment(prisma, null, task.id, userId, 'Ready for review.')
    const updatedComment = await updateComment(prisma, null, comment.id, userId, 'Reviewed.')

    expect(updatedSubtask).toMatchObject({ title: 'Review outline', completed: true })
    expect(comment.author.id).toBe(userId)
    expect(updatedComment.content).toBe('Reviewed.')
    await deleteSubtask(prisma, null, subtask.id, userId)
    await deleteComment(prisma, null, comment.id, userId)
    const refreshed = await listTasks(prisma, workspaceId, userId)
    expect(refreshed[0].subtasks).toHaveLength(0)
    expect(refreshed[0].comments).toHaveLength(0)
  })

  it('aggregates workspace analytics from persisted completions and due dates', async () => {
    const { prisma, workspaceId, userId } = makeMemoryTaskPrisma()
    await createTask(prisma, null, workspaceId, userId, {
      title: 'Completed task',
      description: '',
      status: 'Done',
      priority: 'Urgent',
      subtasks: [],
    })
    await createTask(prisma, null, workspaceId, userId, {
      title: 'Overdue task',
      description: '',
      status: 'Pending',
      priority: 'Low',
      dueDate: '2020-01-01',
      subtasks: [],
    })

    const analytics = await getAnalytics(prisma, workspaceId, userId, '7')

    expect(analytics).toMatchObject({
      totalTasks: 2,
      completedTasks: 1,
      pendingTasks: 1,
      overdueTasks: 1,
    })
    expect(analytics.completionSeries.some((day) => day.count === 1)).toBe(true)
    expect(analytics.priorityDistribution).toContainEqual({ name: 'Urgent', value: 1 })
  })
})
