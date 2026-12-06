import { randomBytes, createHash } from 'node:crypto'
import { AppError, conflict, forbidden, notFound } from '../utils/AppError.js'

const memberInclude = {
  user: {
    select: { id: true, name: true, email: true },
  },
}

export async function requireWorkspaceMember(prisma, workspaceId, userId, adminOnly = false) {
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    include: { workspace: true },
  })
  if (!member) throw notFound('Workspace was not found.')
  if (adminOnly && member.role !== 'ADMIN') throw forbidden('Workspace Admin access is required.')
  return member
}

export async function listWorkspaces(prisma, userId) {
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    include: {
      workspace: {
        include: {
          _count: { select: { members: true, tasks: true } },
          members: { include: memberInclude },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  })
  return memberships.map(({ role, workspace }) => serializeWorkspace(workspace, role))
}

export async function getWorkspace(prisma, workspaceId, userId) {
  const member = await requireWorkspaceMember(prisma, workspaceId, userId)
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      _count: { select: { members: true, tasks: true } },
      members: { include: memberInclude },
    },
  })
  return serializeWorkspace(workspace, member.role)
}

export async function createWorkspace(prisma, userId, name) {
  const workspace = await prisma.workspace.create({
    data: {
      name,
      members: { create: { userId, role: 'ADMIN' } },
    },
    include: {
      _count: { select: { members: true, tasks: true } },
      members: { include: memberInclude },
    },
  })
  return serializeWorkspace(workspace, 'ADMIN')
}

export async function updateWorkspace(prisma, workspaceId, userId, name) {
  await requireWorkspaceMember(prisma, workspaceId, userId, true)
  const workspace = await prisma.workspace.update({
    where: { id: workspaceId },
    data: { name },
    include: {
      _count: { select: { members: true, tasks: true } },
      members: { include: memberInclude },
    },
  })
  return serializeWorkspace(workspace, 'ADMIN')
}

export async function deleteWorkspace(prisma, workspaceId, userId) {
  await requireWorkspaceMember(prisma, workspaceId, userId, true)
  const otherMemberships = await prisma.workspaceMember.count({
    where: { userId, workspaceId: { not: workspaceId } },
  })
  if (otherMemberships === 0) {
    throw conflict('Create or join another workspace before deleting your last workspace.')
  }
  await prisma.workspace.delete({ where: { id: workspaceId } })
}

export async function listMembers(prisma, workspaceId, userId) {
  await requireWorkspaceMember(prisma, workspaceId, userId)
  const [members, invitations] = await Promise.all([
    prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: memberInclude,
      orderBy: { createdAt: 'asc' },
    }),
    prisma.invitation.findMany({
      where: { workspaceId, status: 'PENDING', expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'asc' },
    }),
  ])
  return [
    ...members.map(({ id, role, user }) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role,
      status: 'Active',
      membershipId: id,
    })),
    ...invitations.map((invite) => ({
      id: `invitation-${invite.id}`,
      name: invite.email,
      email: invite.email,
      role: invite.role,
      status: 'Invited',
    })),
  ]
}

export async function inviteMember(prisma, workspaceId, actorId, email, config) {
  await requireWorkspaceMember(prisma, workspaceId, actorId, true)
  const normalizedEmail = email.toLowerCase()
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  })
  if (existingUser && await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: existingUser.id } },
  })) {
    throw conflict('This person is already a workspace member.')
  }
  const pending = await prisma.invitation.findFirst({
    where: { workspaceId, email: normalizedEmail, status: 'PENDING', expiresAt: { gt: new Date() } },
    select: { id: true },
  })
  if (pending) throw conflict('An active invitation already exists for this email.')

  const token = randomBytes(32).toString('base64url')
  const invitation = await prisma.invitation.create({
    data: {
      workspaceId,
      email: normalizedEmail,
      tokenHash: hashToken(token),
      invitedById: actorId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  })
  return {
    id: invitation.id,
    email: invitation.email,
    expiresAt: invitation.expiresAt,
    invitationToken: token,
    invitationUrl: `${config.invitationBaseUrl}?invite=${encodeURIComponent(token)}`,
  }
}

export async function acceptInvitation(prisma, userId, token) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
  })
  if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt <= new Date()) {
    throw new AppError(400, 'INVITATION_INVALID', 'This invitation is invalid or expired.')
  }
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || user.email !== invitation.email) {
    throw forbidden('Sign in with the email address that received this invitation.')
  }
  await prisma.$transaction(async (tx) => {
    await tx.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: invitation.workspaceId, userId } },
      create: { workspaceId: invitation.workspaceId, userId, role: invitation.role },
      update: {},
    })
    await tx.invitation.update({
      where: { id: invitation.id },
      data: { status: 'ACCEPTED', acceptedAt: new Date() },
    })
  })
  return { id: user.id, name: user.name, email: user.email, role: invitation.role, status: 'Active' }
}

export async function updateMemberRole(prisma, workspaceId, actorId, memberId, role) {
  await requireWorkspaceMember(prisma, workspaceId, actorId, true)
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: memberId } },
    include: memberInclude,
  })
  if (!member) throw notFound('Workspace member was not found.')
  if (member.role === 'ADMIN' && role !== 'ADMIN') {
    const admins = await prisma.workspaceMember.count({ where: { workspaceId, role: 'ADMIN' } })
    if (admins <= 1) throw conflict('A workspace must have at least one Admin.')
  }
  const updated = await prisma.workspaceMember.update({
    where: { id: member.id },
    data: { role },
    include: memberInclude,
  })
  return { id: updated.user.id, name: updated.user.name, email: updated.user.email, role: updated.role, status: 'Active' }
}

export async function removeMember(prisma, workspaceId, actorId, memberId) {
  await requireWorkspaceMember(prisma, workspaceId, actorId, true)
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: memberId } },
  })
  if (!member) throw notFound('Workspace member was not found.')
  if (member.role === 'ADMIN') {
    const admins = await prisma.workspaceMember.count({ where: { workspaceId, role: 'ADMIN' } })
    if (admins <= 1) throw conflict('A workspace must have at least one Admin.')
  }
  await prisma.$transaction(async (tx) => {
    await tx.task.updateMany({
      where: { workspaceId, assigneeId: memberId },
      data: { assigneeId: null },
    })
    await tx.workspaceMember.delete({ where: { id: member.id } })
  })
}

export function serializeWorkspace(workspace, role) {
  return {
    id: workspace.id,
    name: workspace.name,
    createdAt: workspace.createdAt,
    role,
    members: (workspace.members ?? []).map(({ id, role: memberRole, user }) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: memberRole,
      status: 'Active',
      membershipId: id,
    })),
    memberCount: workspace._count?.members ?? workspace.members?.length ?? 0,
    taskCount: workspace._count?.tasks ?? 0,
  }
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}
