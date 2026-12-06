import bcrypt from 'bcryptjs'
import { AppError, conflict, unauthorized } from '../utils/AppError.js'
import { createAccessToken } from '../utils/jwt.js'

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  emailNotifications: true,
  inAppNotifications: true,
  createdAt: true,
  updatedAt: true,
}

export async function register(prisma, input, config) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } })
  if (existing) throw conflict('An account with this email already exists.')

  const passwordHash = await bcrypt.hash(input.password, 12)
  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: { name: input.name, email: input.email, passwordHash },
      select: publicUserSelect,
    })
    const workspace = await tx.workspace.create({
      data: { name: 'Project Workspace' },
    })
    await tx.workspaceMember.create({
      data: { userId: createdUser.id, workspaceId: workspace.id, role: 'ADMIN' },
    })
    return createdUser
  })

  return session(user, config)
}

export async function login(prisma, input, config) {
  const user = await prisma.user.findUnique({ where: { email: input.email } })
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }
  return session(toPublicUser(user), config)
}

export async function currentUser(prisma, userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  })
  if (!user) throw unauthorized()
  return user
}

export async function updateProfile(prisma, userId, input) {
  const duplicate = await prisma.user.findFirst({
    where: { email: input.email, id: { not: userId } },
    select: { id: true },
  })
  if (duplicate) throw conflict('An account with this email already exists.')
  return prisma.user.update({
    where: { id: userId },
    data: { name: input.name, email: input.email },
    select: publicUserSelect,
  })
}

export async function updatePassword(prisma, userId, input) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || !(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw new AppError(400, 'INVALID_PASSWORD', 'The current password is incorrect.')
  }
  if (await bcrypt.compare(input.newPassword, user.passwordHash)) {
    throw new AppError(400, 'PASSWORD_UNCHANGED', 'Choose a password different from your current password.')
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(input.newPassword, 12) },
  })
}

export async function updatePreferences(prisma, userId, input) {
  return prisma.user.update({
    where: { id: userId },
    data: input,
    select: publicUserSelect,
  })
}

function session(user, config) {
  return {
    accessToken: createAccessToken(user, config.jwtSecret, config.jwtExpiresIn),
    user,
  }
}

function toPublicUser(user) {
  const { passwordHash: _passwordHash, ...publicUser } = user
  return publicUser
}
