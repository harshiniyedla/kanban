import * as taskService from '../services/taskService.js'

export function taskController({ prisma, io }) {
  return {
    list: async (req, res) => res.json({
      data: await taskService.listTasks(
        prisma, req.params.workspaceId, req.user.id, req.validatedQuery,
      ),
    }),
    create: async (req, res) => res.status(201).json({
      data: await taskService.createTask(
        prisma, io, req.params.workspaceId, req.user.id, req.body,
      ),
    }),
    get: async (req, res) => res.json({
      data: await taskService.getTask(prisma, req.params.taskId, req.user.id),
    }),
    update: async (req, res) => res.json({
      data: await taskService.updateTask(prisma, io, req.params.taskId, req.user.id, req.body),
    }),
    remove: async (req, res) => {
      await taskService.deleteTask(prisma, io, req.params.taskId, req.user.id)
      res.status(204).end()
    },
    createSubtask: async (req, res) => res.status(201).json({
      data: await taskService.createSubtask(
        prisma, io, req.params.taskId, req.user.id, req.body,
      ),
    }),
    updateSubtask: async (req, res) => res.json({
      data: await taskService.updateSubtask(
        prisma, io, req.params.subtaskId, req.user.id, req.body,
      ),
    }),
    removeSubtask: async (req, res) => {
      await taskService.deleteSubtask(prisma, io, req.params.subtaskId, req.user.id)
      res.status(204).end()
    },
    createComment: async (req, res) => res.status(201).json({
      data: await taskService.createComment(
        prisma, io, req.params.taskId, req.user.id, req.body.content,
      ),
    }),
    updateComment: async (req, res) => res.json({
      data: await taskService.updateComment(
        prisma, io, req.params.commentId, req.user.id, req.body.content,
      ),
    }),
    removeComment: async (req, res) => {
      await taskService.deleteComment(prisma, io, req.params.commentId, req.user.id)
      res.status(204).end()
    },
    dashboard: async (req, res) => res.json({
      data: await taskService.getDashboard(prisma, req.params.workspaceId, req.user.id),
    }),
    analytics: async (req, res) => res.json({
      data: await taskService.getAnalytics(
        prisma, req.params.workspaceId, req.user.id, req.validatedQuery?.range,
      ),
    }),
    activity: async (req, res) => res.json({
      data: await taskService.getActivity(prisma, req.params.workspaceId, req.user.id),
    }),
  }
}
