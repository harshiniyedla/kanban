import { Router } from 'express'
import { notificationController } from '../controllers/notificationController.js'
import { authenticate } from '../middleware/authenticate.js'
import { validateParams, validateQuery } from '../middleware/validate.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { notificationQuerySchema, uuidParamsSchema } from '../validators/schemas.js'

export function createNotificationRoutes(dependencies) {
  const router = Router()
  const controller = notificationController(dependencies)
  router.use(authenticate(dependencies.config.jwtSecret))
  router.get('/', validateQuery(notificationQuerySchema), asyncHandler(controller.list))
  router.patch('/read-all', asyncHandler(controller.readAll))
  router.patch('/:notificationId/read', validateParams(uuidParamsSchema), asyncHandler(controller.read))
  return router
}
