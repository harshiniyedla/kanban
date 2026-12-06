import * as authService from '../services/authService.js'

export function authController({ prisma, config }) {
  return {
    register: async (req, res) => res.status(201).json({
      data: await authService.register(prisma, req.body, config),
    }),
    login: async (req, res) => res.json({
      data: await authService.login(prisma, req.body, config),
    }),
    me: async (req, res) => res.json({
      data: await authService.currentUser(prisma, req.user.id),
    }),
    logout: async (_req, res) => res.status(204).end(),
    updateProfile: async (req, res) => res.json({
      data: await authService.updateProfile(prisma, req.user.id, req.body),
    }),
    updatePassword: async (req, res) => {
      await authService.updatePassword(prisma, req.user.id, req.body)
      res.status(204).end()
    },
    updatePreferences: async (req, res) => res.json({
      data: await authService.updatePreferences(prisma, req.user.id, req.body),
    }),
  }
}
