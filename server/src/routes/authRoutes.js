import { Router } from 'express'
import { authController } from '../controllers/authController.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { authenticate } from '../middleware/authenticate.js'
import { validate } from '../middleware/validate.js'
import { loginSchema, passwordSchema, preferencesSchema, profileSchema, registerSchema } from '../validators/schemas.js'

export function createAuthRoutes(dependencies) {
  const router = Router()
  const controller = authController(dependencies)
  const auth = authenticate(dependencies.config.jwtSecret)

  router.post('/register', validate(registerSchema), asyncHandler(controller.register))
  router.post('/login', validate(loginSchema), asyncHandler(controller.login))
  router.post('/logout', auth, asyncHandler(controller.logout))
  router.get('/me', auth, asyncHandler(controller.me))
  router.put('/me', auth, validate(profileSchema), asyncHandler(controller.updateProfile))
  router.put('/me/password', auth, validate(passwordSchema), asyncHandler(controller.updatePassword))
  router.put('/me/preferences', auth, validate(preferencesSchema), asyncHandler(controller.updatePreferences))
  return router
}
