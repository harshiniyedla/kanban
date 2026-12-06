import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit'
import { taskApi } from '../../services/api.js'
import { getApiErrorMessage } from '../../services/apiClient.js'
import { selectSelectedWorkspaceId } from '../workspaces/workspaceSlice.js'

const MAX_ACTIVITY_ITEMS = 100

function normalizeActivity(event) {
  if (!event || typeof event.id !== 'string' || typeof event.workspaceId !== 'string') {
    return null
  }
  const type = event.type === 'task_created' || event.type === 'task_deleted'
    ? event.type
    : 'task_updated'
  return {
    id: event.id,
    type,
    taskId: String(event.taskId || ''),
    taskTitle: String(event.taskTitle || 'Untitled task'),
    workspaceId: event.workspaceId,
    occurredAt: event.occurredAt ?? event.createdAt ?? new Date().toISOString(),
    actorName: event.user?.name ?? '',
  }
}

export const fetchWorkspaceActivity = createAsyncThunk(
  'taskEvents/fetchWorkspaceActivity',
  async (workspaceId, { rejectWithValue }) => {
    try {
      return (await taskApi.activity(workspaceId)).map(normalizeActivity).filter(Boolean)
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to load recent activity.'))
    }
  },
)

const taskEventsSlice = createSlice({
  name: 'taskEvents',
  initialState: { items: [], status: 'idle', error: null },
  reducers: {
    taskEventReceived(state, action) {
      const event = normalizeActivity(action.payload)
      if (!event || state.items.some((item) => item.id === event.id)) return
      event.live = true
      state.items.unshift(event)
      state.items.length = Math.min(state.items.length, MAX_ACTIVITY_ITEMS)
    },
    clearTaskEvents(state) {
      state.items = []
      state.error = null
      state.status = 'idle'
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchWorkspaceActivity.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchWorkspaceActivity.fulfilled, (state, action) => {
        const freshItems = action.payload
        const workspaceId = action.meta.arg
        const liveItems = state.items.filter((item) => item.workspaceId === workspaceId)
        const merged = new Map(freshItems.map((item) => [item.id, item]))
        liveItems.forEach((item) => merged.set(item.id, item))
        state.items = [...merged.values()]
          .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
          .slice(0, MAX_ACTIVITY_ITEMS)
        state.status = 'idle'
      })
      .addCase(fetchWorkspaceActivity.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.payload || action.error.message
      })
  },
})

export const { clearTaskEvents, taskEventReceived } = taskEventsSlice.actions

export function getTaskEventLabel(eventType) {
  if (eventType === 'task_created') return 'Task created'
  if (eventType === 'task_deleted') return 'Task deleted'
  return 'Task updated'
}

export const selectTaskEventItems = (state) => state.taskEvents.items
export const selectRecentTaskEvents = createSelector(
  [selectTaskEventItems, selectSelectedWorkspaceId],
  (items, workspaceId) => workspaceId
    ? items
      .filter((event) => event.workspaceId === workspaceId)
      .slice()
      .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
      .slice(0, 8)
    : [],
)

export default taskEventsSlice.reducer
