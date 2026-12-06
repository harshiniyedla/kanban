import { Router } from 'express'
import { taskController } from '../controllers/taskController.js'
import { authenticate } from '../middleware/authenticate.js'
import { validate, validateParams, validateQuery } from '../middleware/validate.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  analyticsQuerySchema,
  commentSchema,
  subtaskCreateSchema,
  subtaskSchema,
  taskCreateSchema,
  taskQuerySchema,
  taskUpdateSchema,
  uuidParamsSchema,
} from '../validators/schemas.js'

export function createTaskRoutes(dependencies) {
  const router = Router()
  const controller = taskController(dependencies)
  const auth = authenticate(dependencies.config.jwtSecret)
  const params = validateParams(uuidParamsSchema)
  router.use(auth)

  router.get('/workspaces/:workspaceId/tasks', params, validateQuery(taskQuerySchema), asyncHandler(controller.list))
  router.post('/workspaces/:workspaceId/tasks', params, validate(taskCreateSchema), asyncHandler(controller.create))
  router.get('/workspaces/:workspaceId/dashboard', params, asyncHandler(controller.dashboard))
  router.get('/workspaces/:workspaceId/analytics', params, validateQuery(analyticsQuerySchema), asyncHandler(controller.analytics))
  router.get('/workspaces/:workspaceId/activity', params, asyncHandler(controller.activity))

  router.get('/tasks/:taskId', params, asyncHandler(controller.get))
  router.put('/tasks/:taskId', params, validate(taskUpdateSchema), asyncHandler(controller.update))
  router.patch('/tasks/:taskId', params, validate(taskUpdateSchema), asyncHandler(controller.update))
  router.delete('/tasks/:taskId', params, asyncHandler(controller.remove))

  router.post('/tasks/:taskId/subtasks', params, validate(subtaskCreateSchema), asyncHandler(controller.createSubtask))
  router.put('/subtasks/:subtaskId', params, validate(subtaskSchema), asyncHandler(controller.updateSubtask))
  router.delete('/subtasks/:subtaskId', params, asyncHandler(controller.removeSubtask))

  router.post('/tasks/:taskId/comments', params, validate(commentSchema), asyncHandler(controller.createComment))
  router.put('/comments/:commentId', params, validate(commentSchema), asyncHandler(controller.updateComment))
  router.delete('/comments/:commentId', params, asyncHandler(controller.removeComment))
  return router
}
