import { createServer } from 'node:http'
import { createApp } from './src/app.js'
import { getConfig } from './src/config/env.js'
import { prisma } from './src/config/prisma.js'
import { createSocketServer } from './src/sockets/createSocketServer.js'

const config = getConfig()
const app = createApp({ prisma, config })
const httpServer = createServer(app)
const io = createSocketServer(httpServer, { prisma, config })
app.locals.io = io

httpServer.listen(config.port, () => {
  console.log(`Kanban API listening on http://localhost:${config.port}`)
  console.log(`API docs available at http://localhost:${config.port}/api/docs`)
})

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down the API.`)
  io.close()
  httpServer.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))
