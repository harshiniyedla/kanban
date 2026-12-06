import { Router } from 'express'
import { workspaceController } from '../controllers/workspaceController.js'
import { authenticate } from '../middleware/authenticate.js'
import { validate, validateParams } from '../middleware/validate.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { acceptInviteSchema, inviteSchema, roleSchema, uuidParamsSchema, workspaceSchema } from '../validators/schemas.js'

export function createWorkspaceRoutes(dependencies) {
  const router = Router()
  const controller = workspaceController(dependencies)
  const auth = authenticate(dependencies.config.jwtSecret)
  const workspaceId = validateParams(uuidParamsSchema)

  router.use(auth)
  router.get('/', asyncHandler(controller.list))
  router.post('/', validate(workspaceSchema), asyncHandler(controller.create))
  router.post('/invitations/accept', validate(acceptInviteSchema), asyncHandler(controller.acceptInvitation))
  router.get('/:workspaceId', workspaceId, asyncHandler(controller.get))
  router.put('/:workspaceId', workspaceId, validate(workspaceSchema), asyncHandler(controller.update))
  router.delete('/:workspaceId', workspaceId, asyncHandler(controller.remove))
  router.get('/:workspaceId/members', workspaceId, asyncHandler(controller.members))
  router.post('/:workspaceId/invitations', workspaceId, validate(inviteSchema), asyncHandler(controller.invite))
  router.put(
    '/:workspaceId/members/:memberId/role',
    workspaceId,
    validateParams(uuidParamsSchema),
    validate(roleSchema),
    asyncHandler(controller.changeRole),
  )
  router.delete(
    '/:workspaceId/members/:memberId',
    workspaceId,
    validateParams(uuidParamsSchema),
    asyncHandler(controller.removeMember),
  )
  return router
}
