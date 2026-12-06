import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import { z } from 'zod'

const workspaceIdSchema = z.string().uuid()

export function createSocketServer(httpServer, { prisma, config }) {
  const io = new Server(httpServer, {
    cors: { origin: config.clientOrigin.split(',').map((origin) => origin.trim()), credentials: true },
    transports: ['websocket', 'polling'],
  })

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token
    if (typeof token !== 'string') return next(new Error('Authentication required.'))
    try {
      const payload = jwt.verify(token, config.jwtSecret, {
        issuer: 'kanban-task-manager',
        audience: 'kanban-client',
      })
      if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
        return next(new Error('Invalid access token.'))
      }
      socket.data.user = { id: payload.sub, email: payload.email }
      return next()
    } catch {
      return next(new Error('Invalid or expired access token.'))
    }
  })

  io.on('connection', (socket) => {
    socket.on('workspace:join', async (workspaceId, acknowledge = () => {}) => {
      const parsed = workspaceIdSchema.safeParse(workspaceId)
      if (!parsed.success) return acknowledge({ error: 'Invalid workspace.' })
      try {
        const membership = await prisma.workspaceMember.findUnique({
          where: {
            workspaceId_userId: {
              workspaceId: parsed.data,
              userId: socket.data.user.id,
            },
          },
          select: { id: true },
        })
        if (!membership) return acknowledge({ error: 'Workspace access denied.' })
        await socket.join(`workspace:${parsed.data}`)
        return acknowledge({ joined: true, workspaceId: parsed.data })
      } catch {
        return acknowledge({ error: 'Unable to join workspace.' })
      }
    })

    socket.on('workspace:leave', (workspaceId, acknowledge = () => {}) => {
      const parsed = workspaceIdSchema.safeParse(workspaceId)
      if (!parsed.success) return acknowledge({ error: 'Invalid workspace.' })
      socket.leave(`workspace:${parsed.data}`)
      return acknowledge({ left: true, workspaceId: parsed.data })
    })
  })

  return io
}
