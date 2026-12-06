import jwt from 'jsonwebtoken'

export function createAccessToken(user, secret, expiresIn) {
  return jwt.sign({ email: user.email }, secret, {
    subject: user.id,
    expiresIn,
    issuer: 'kanban-task-manager',
    audience: 'kanban-client',
  })
}
