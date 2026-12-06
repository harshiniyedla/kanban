import { notFound } from '../utils/AppError.js'

export async function listNotifications(prisma, userId, unreadOnly = false) {
  const notifications = await prisma.notification.findMany({
    where: { userId, ...(unreadOnly ? { readAt: null } : {}) },
    include: {
      workspace: { select: { id: true, name: true } },
      task: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  return notifications
}

export async function markNotificationRead(prisma, userId, notificationId) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { readAt: new Date() },
  })
  if (!result.count) throw notFound('Notification was not found.')
}

export async function markAllNotificationsRead(prisma, userId) {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  })
  return { updated: result.count }
}
