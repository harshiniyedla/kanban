import { apiClient, apiData } from './apiClient.js'

export const authApi = {
  login: (credentials) => apiData(apiClient.post('/auth/login', credentials)),
  register: (details) => apiData(apiClient.post('/auth/register', details)),
  currentUser: () => apiData(apiClient.get('/auth/me')),
  logout: () => apiClient.post('/auth/logout'),
  updateProfile: (details) => apiData(apiClient.put('/auth/me', details)),
  updatePassword: (details) => apiClient.put('/auth/me/password', details),
  updatePreferences: (details) => apiData(apiClient.put('/auth/me/preferences', details)),
}

export const workspaceApi = {
  list: () => apiData(apiClient.get('/workspaces')),
  create: (details) => apiData(apiClient.post('/workspaces', details)),
  update: (workspaceId, details) => apiData(apiClient.put(`/workspaces/${workspaceId}`, details)),
  remove: (workspaceId) => apiClient.delete(`/workspaces/${workspaceId}`),
  members: (workspaceId) => apiData(apiClient.get(`/workspaces/${workspaceId}/members`)),
  invite: (workspaceId, details) => apiData(apiClient.post(`/workspaces/${workspaceId}/invitations`, details)),
  acceptInvitation: (token) => apiData(apiClient.post('/workspaces/invitations/accept', { token })),
  updateRole: (workspaceId, memberId, role) =>
    apiData(apiClient.put(`/workspaces/${workspaceId}/members/${memberId}/role`, { role })),
  removeMember: (workspaceId, memberId) =>
    apiClient.delete(`/workspaces/${workspaceId}/members/${memberId}`),
}

export const taskApi = {
  list: (workspaceId, filters = {}) =>
    apiData(apiClient.get(`/workspaces/${workspaceId}/tasks`, { params: filters })),
  get: (taskId) => apiData(apiClient.get(`/tasks/${taskId}`)),
  create: (workspaceId, details) =>
    apiData(apiClient.post(`/workspaces/${workspaceId}/tasks`, details)),
  update: (taskId, details) => apiData(apiClient.patch(`/tasks/${taskId}`, details)),
  remove: (taskId) => apiClient.delete(`/tasks/${taskId}`),
  createSubtask: (taskId, details) =>
    apiData(apiClient.post(`/tasks/${taskId}/subtasks`, details)),
  updateSubtask: (subtaskId, details) =>
    apiData(apiClient.put(`/subtasks/${subtaskId}`, details)),
  removeSubtask: (subtaskId) => apiClient.delete(`/subtasks/${subtaskId}`),
  createComment: (taskId, details) =>
    apiData(apiClient.post(`/tasks/${taskId}/comments`, details)),
  updateComment: (commentId, details) =>
    apiData(apiClient.put(`/comments/${commentId}`, details)),
  removeComment: (commentId) => apiClient.delete(`/comments/${commentId}`),
  dashboard: (workspaceId) => apiData(apiClient.get(`/workspaces/${workspaceId}/dashboard`)),
  analytics: (workspaceId, range = '30') =>
    apiData(apiClient.get(`/workspaces/${workspaceId}/analytics`, { params: { range } })),
  activity: (workspaceId) => apiData(apiClient.get(`/workspaces/${workspaceId}/activity`)),
}

export const notificationApi = {
  list: (unreadOnly = false) =>
    apiData(apiClient.get('/notifications', { params: { unreadOnly } })),
  markRead: (notificationId) => apiClient.patch(`/notifications/${notificationId}/read`),
  markAllRead: () => apiData(apiClient.patch('/notifications/read-all')),
}
