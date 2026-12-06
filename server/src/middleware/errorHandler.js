import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'

export function notFoundHandler(_req, res) {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'The requested endpoint was not found.' },
  })
}

export function errorHandler(error, _req, res, _next) {
  if (res.headersSent) return

  if (error instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
      },
    })
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: { code: 'CONFLICT', message: 'A record with these values already exists.' },
      })
    }
    if (error.code === 'P2025') {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'The requested resource was not found.' },
      })
    }
  }

  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({
      error: { code: error.code ?? 'REQUEST_ERROR', message: error.message },
    })
  }

  console.error(error)
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' },
  })
}
