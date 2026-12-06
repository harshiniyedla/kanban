import * as notificationService from '../services/notificationService.js'

export function notificationController({ prisma }) {
  return {
    list: async (req, res) => res.json({
      data: await notificationService.listNotifications(
        prisma, req.user.id, req.validatedQuery?.unreadOnly === 'true',
      ),
    }),
    read: async (req, res) => {
      await notificationService.markNotificationRead(
        prisma, req.user.id, req.params.notificationId,
      )
      res.status(204).end()
    },
    readAll: async (req, res) => res.json({
      data: await notificationService.markAllNotificationsRead(prisma, req.user.id),
    }),
  }
}
