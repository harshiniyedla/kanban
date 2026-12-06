import * as workspaceService from '../services/workspaceService.js'

export function workspaceController({ prisma, config }) {
  return {
    list: async (req, res) => res.json({
      data: await workspaceService.listWorkspaces(prisma, req.user.id),
    }),
    get: async (req, res) => res.json({
      data: await workspaceService.getWorkspace(prisma, req.params.workspaceId, req.user.id),
    }),
    create: async (req, res) => res.status(201).json({
      data: await workspaceService.createWorkspace(prisma, req.user.id, req.body.name),
    }),
    update: async (req, res) => res.json({
      data: await workspaceService.updateWorkspace(
        prisma, req.params.workspaceId, req.user.id, req.body.name,
      ),
    }),
    remove: async (req, res) => {
      await workspaceService.deleteWorkspace(prisma, req.params.workspaceId, req.user.id)
      res.status(204).end()
    },
    members: async (req, res) => res.json({
      data: await workspaceService.listMembers(prisma, req.params.workspaceId, req.user.id),
    }),
    invite: async (req, res) => res.status(201).json({
      data: await workspaceService.inviteMember(
        prisma,
        req.params.workspaceId,
        req.user.id,
        req.body.email,
        config,
      ),
    }),
    acceptInvitation: async (req, res) => res.json({
      data: await workspaceService.acceptInvitation(prisma, req.user.id, req.body.token),
    }),
    changeRole: async (req, res) => res.json({
      data: await workspaceService.updateMemberRole(
        prisma,
        req.params.workspaceId,
        req.user.id,
        req.params.memberId,
        req.body.role,
      ),
    }),
    removeMember: async (req, res) => {
      await workspaceService.removeMember(
        prisma, req.params.workspaceId, req.user.id, req.params.memberId,
      )
      res.status(204).end()
    },
  }
}
