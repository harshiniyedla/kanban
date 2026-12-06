import jwt from 'jsonwebtoken'
import { unauthorized } from '../utils/AppError.js'

export function authenticate(secret) {
  return (req, _res, next) => {
    const header = req.get('authorization')
    if (!header?.startsWith('Bearer ')) return next(unauthorized())

    try {
      const payload = jwt.verify(header.slice(7), secret, {
        issuer: 'kanban-task-manager',
        audience: 'kanban-client',
      })
      if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
        return next(unauthorized('The access token is invalid.'))
      }
      req.user = { id: payload.sub, email: payload.email }
      return next()
    } catch {
      return next(unauthorized('The access token is invalid or expired.'))
    }
  }
}
