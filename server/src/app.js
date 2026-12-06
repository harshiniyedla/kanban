import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import swaggerUi from 'swagger-ui-express'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { createAuthRoutes } from './routes/authRoutes.js'
import { createNotificationRoutes } from './routes/notificationRoutes.js'
import { createTaskRoutes } from './routes/taskRoutes.js'
import { createWorkspaceRoutes } from './routes/workspaceRoutes.js'

const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Kanban Task Manager API',
    version: '1.0.0',
    description: 'REST API for authenticated Kanban workspaces, task management, and analytics.',
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/register': { post: { summary: 'Register a user', responses: { 201: { description: 'Registered' } } } },
    '/auth/login': { post: { summary: 'Sign in', responses: { 200: { description: 'Signed in' } } } },
    '/auth/me': { get: { summary: 'Get current user', responses: { 200: { description: 'Current user' } } } },
    '/workspaces': {
      get: { summary: 'List workspaces', responses: { 200: { description: 'Workspace list' } } },
      post: { summary: 'Create a workspace', responses: { 201: { description: 'Workspace created' } } },
    },
    '/workspaces/{workspaceId}/tasks': {
      get: { summary: 'List workspace tasks', responses: { 200: { description: 'Task list' } } },
      post: { summary: 'Create a task', responses: { 201: { description: 'Task created' } } },
    },
    '/tasks/{taskId}': {
      get: { summary: 'Get a task', responses: { 200: { description: 'Task details' } } },
      patch: { summary: 'Update a task or its board order', responses: { 200: { description: 'Task updated' } } },
      delete: { summary: 'Delete a task', responses: { 204: { description: 'Task deleted' } } },
    },
    '/workspaces/{workspaceId}/analytics': {
      get: { summary: 'Get workspace analytics', responses: { 200: { description: 'Workspace analytics' } } },
    },
  },
}

export function createApp({ prisma, config, io } = {}) {
  if (!prisma || !config) throw new Error('createApp requires Prisma and application config.')
  const app = express()
  const allowedOrigins = config.clientOrigin.split(',').map((origin) => origin.trim())
  const socketEvents = io ?? {
    to(room) {
      return app.locals.io.to(room)
    },
  }

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
      return callback(new Error('Origin is not allowed by CORS.'))
    },
    credentials: true,
  }))
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: false, limit: '1mb' }))

  app.get('/api/health/live', (_req, res) => res.json({ status: 'ok' }))
  app.get('/api/health/ready', async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      return res.json({ status: 'ready', database: 'connected' })
    } catch (error) {
      return next(error)
    }
  })
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument, {
    explorer: true,
    customSiteTitle: 'Kanban Task Manager API',
  }))
  app.get('/api/openapi.json', (_req, res) => res.json(openApiDocument))

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' } },
  })
  const dependencies = { prisma, config, io: socketEvents }
  app.use('/api/auth', authLimiter, createAuthRoutes(dependencies))
  app.use('/api/workspaces', createWorkspaceRoutes(dependencies))
  app.use('/api', createTaskRoutes(dependencies))
  app.use('/api/notifications', createNotificationRoutes(dependencies))

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
