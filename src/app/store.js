import { configureStore } from '@reduxjs/toolkit'
import taskEventsReducer from '../features/tasks/taskEvents.js'
import taskReducer from '../features/tasks/taskSlice.js'
import taskRequestReducer from '../features/tasks/taskRequestSlice.js'
import authReducer from '../features/auth/authSlice.js'
import notificationReducer from '../features/notifications/notificationSlice.js'
import workspaceReducer, {
  persistSelectedWorkspaceId,
} from '../features/workspaces/workspaceSlice.js'

const LEGACY_BUSINESS_KEYS = [
  'kanban-tasks',
  'kanban-board-state',
  'kanban-workspaces',
  'kanban-demo-users',
  'kanban-auth-session',
  'kanban-task-activity',
]

function clearLegacyBusinessData() {
  try {
    LEGACY_BUSINESS_KEYS.forEach((key) => localStorage.removeItem(key))
  } catch (error) {
    console.error('Unable to clear legacy local workspace data.', error)
  }
}

clearLegacyBusinessData()

export const store = configureStore({
  reducer: {
    tasks: taskReducer,
    taskRequest: taskRequestReducer,
    workspaces: workspaceReducer,
    auth: authReducer,
    taskEvents: taskEventsReducer,
    notifications: notificationReducer,
  },
})

let previousWorkspaceId = store.getState().workspaces.selectedWorkspaceId
store.subscribe(() => {
  const selectedWorkspaceId = store.getState().workspaces.selectedWorkspaceId
  if (selectedWorkspaceId !== previousWorkspaceId) {
    persistSelectedWorkspaceId(selectedWorkspaceId)
    previousWorkspaceId = selectedWorkspaceId
  }
})
