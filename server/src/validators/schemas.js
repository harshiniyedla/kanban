import { z } from 'zod'

const uuid = z.string().uuid()
const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase())
const taskStatus = z.enum(['Pending', 'Processing', 'Done'])
const priority = z.enum(['Low', 'Medium', 'High', 'Urgent'])
const password = z.string().min(10).max(72).refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Password must be at most 72 UTF-8 bytes.',
)

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email,
  password,
})

export const loginSchema = z.object({ email, password: z.string().min(1).max(72).refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Password must be at most 72 UTF-8 bytes.',
) })
export const profileSchema = z.object({ name: z.string().trim().min(1).max(120), email })
export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: password,
})
export const preferencesSchema = z.object({
  emailNotifications: z.boolean(),
  inAppNotifications: z.boolean(),
})
export const workspaceSchema = z.object({ name: z.string().trim().min(1).max(60) })
export const inviteSchema = z.object({ email })
export const acceptInviteSchema = z.object({ token: z.string().min(20).max(200) })
export const roleSchema = z.object({ role: z.enum(['ADMIN', 'MEMBER']) })

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().max(10000).optional().default(''),
  status: taskStatus.default('Pending'),
  priority: priority,
  dueDate: z.string().date().nullable().optional(),
  order: z.number().int().min(0).optional(),
  assigneeId: uuid.nullable().optional(),
  subtasks: z.array(z.object({
    title: z.string().trim().min(1).max(120),
    completed: z.boolean().optional().default(false),
  })).max(100).optional().default([]),
})

export const taskUpdateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(10000).optional(),
  status: taskStatus.optional(),
  priority: priority.optional(),
  dueDate: z.string().date().nullable().optional(),
  order: z.number().int().min(0).optional(),
  assigneeId: uuid.nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one task field must be provided.')

export const subtaskSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  completed: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one checklist field must be provided.')
export const subtaskCreateSchema = z.object({
  title: z.string().trim().min(1).max(120),
  completed: z.boolean().optional(),
})

export const commentSchema = z.object({ content: z.string().trim().min(1).max(2000) })

export const taskQuerySchema = z.object({
  status: taskStatus.optional(),
  priority: priority.optional(),
  assigneeId: uuid.optional(),
  search: z.string().max(120).optional(),
  dueFrom: z.string().date().optional(),
  dueTo: z.string().date().optional(),
  sort: z.enum(['createdAt', 'dueDate', 'priority', 'order']).optional(),
})

export const analyticsQuerySchema = z.object({
  range: z.enum(['7', '30', '90', 'all']).optional(),
})

export const notificationQuerySchema = z.object({
  unreadOnly: z.enum(['true', 'false']).optional(),
})

export const uuidParamsSchema = z.object({
  workspaceId: uuid.optional(),
  taskId: uuid.optional(),
  subtaskId: uuid.optional(),
  commentId: uuid.optional(),
  notificationId: uuid.optional(),
  memberId: uuid.optional(),
})
