import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getApiErrorMessage } from '../../services/apiClient.js'
import { taskApi } from '../../services/api.js'

export const TASK_STATUSES = ['Pending', 'Processing', 'Done']
export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent']

let latestWorkspaceRequestId = null

export function normalizeTaskRecord(task) {
  const dueDate = task.dueDate
  return {
    ...task,
    title: task.title || 'Untitled task',
    description: task.description ?? '',
    dueDate: dueDate
      ? typeof dueDate === 'string'
        ? dueDate.slice(0, 10)
        : new Date(dueDate).toISOString().slice(0, 10)
      : '',
    assignee: task.assignee ?? { id: '', name: 'Unassigned', avatar: '' },
    subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
    comments: Array.isArray(task.comments) ? task.comments : [],
    completedAt: task.completedAt ?? '',
  }
}

function toTaskRequest(task) {
  return {
    title: task.title,
    description: task.description ?? '',
    status: task.status ?? 'Pending',
    priority: task.priority,
    dueDate: normalizeDateInput(task.dueDate),
    order: Number.isInteger(task.order) && task.order >= 0 ? task.order : undefined,
    assigneeId: task.assigneeId || task.assignee?.id || null,
    subtasks: (task.subtasks ?? []).map(({ title, completed }) => ({ title, completed })),
  }
}

function toTaskUpdates(updates) {
  const result = { ...updates }
  delete result.workspaceId
  const assignee = result.assignee
  delete result.assignee
  const assigneeId = result.assigneeId
  delete result.assigneeId
  if (assignee !== undefined || assigneeId !== undefined) {
    result.assigneeId = assigneeId !== undefined ? assigneeId : assignee?.id || null
  }
  if (Object.hasOwn(result, 'dueDate')) {
    result.dueDate = normalizeDateInput(result.dueDate)
  }
  return result
}

function normalizeDateInput(value) {
  if (!value) return null
  return typeof value === 'string' ? value.slice(0, 10) : new Date(value).toISOString().slice(0, 10)
}

function replaceTask(state, task) {
  const normalized = normalizeTaskRecord(task)
  const index = state.findIndex((item) => item.id === normalized.id)
  if (index >= 0) state[index] = normalized
  else state.push(normalized)
}

function taskThunkError(error, fallback) {
  return getApiErrorMessage(error, fallback)
}

export const fetchWorkspaceTasks = createAsyncThunk(
  'tasks/fetchWorkspace',
  async (workspaceId, { requestId, rejectWithValue }) => {
    latestWorkspaceRequestId = requestId
    try {
      const tasks = await taskApi.list(workspaceId)
      return { workspaceId, tasks: tasks.map(normalizeTaskRecord) }
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to load workspace tasks.'))
    }
  },
)

export const addTask = createAsyncThunk(
  'tasks/create',
  async (task, { rejectWithValue }) => {
    try {
      const created = await taskApi.create(task.workspaceId, toTaskRequest(task))
      return normalizeTaskRecord(created)
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to create task.'))
    }
  },
)

export const updateTask = createAsyncThunk(
  'tasks/update',
  async ({ id, updates }, { rejectWithValue }) => {
    try {
      const updated = await taskApi.update(id, toTaskUpdates(updates))
      return normalizeTaskRecord(updated)
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to update task.'))
    }
  },
)

export const deleteTask = createAsyncThunk(
  'tasks/delete',
  async (taskId, { rejectWithValue }) => {
    try {
      await taskApi.remove(taskId)
      return taskId
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to delete task.'))
    }
  },
)

export const moveTask = createAsyncThunk(
  'tasks/move',
  async ({ id, status, order }, { rejectWithValue }) => {
    try {
      return normalizeTaskRecord(await taskApi.update(id, { status, order }))
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to move task.'))
    }
  },
)

export const addSubtask = createAsyncThunk(
  'tasks/createSubtask',
  async ({ taskId, title, completed = false }, { rejectWithValue }) => {
    try {
      await taskApi.createSubtask(taskId, { title, completed })
      return normalizeTaskRecord(await taskApi.get(taskId))
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to add checklist item.'))
    }
  },
)

export const updateSubtask = createAsyncThunk(
  'tasks/updateSubtask',
  async ({ taskId, subtaskId, updates }, { rejectWithValue }) => {
    try {
      await taskApi.updateSubtask(subtaskId, updates)
      return normalizeTaskRecord(await taskApi.get(taskId))
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to update checklist item.'))
    }
  },
)

export const deleteSubtask = createAsyncThunk(
  'tasks/deleteSubtask',
  async ({ taskId, subtaskId }, { rejectWithValue }) => {
    try {
      await taskApi.removeSubtask(subtaskId)
      return normalizeTaskRecord(await taskApi.get(taskId))
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to delete checklist item.'))
    }
  },
)

export const toggleSubtask = createAsyncThunk(
  'tasks/toggleSubtask',
  async ({ taskId, subtaskId }, { getState, rejectWithValue }) => {
    const task = getState().tasks.find((item) => item.id === taskId)
    const subtask = task?.subtasks.find((item) => item.id === subtaskId)
    if (!subtask) return rejectWithValue('Checklist item was not found.')
    try {
      await taskApi.updateSubtask(subtaskId, { completed: !subtask.completed })
      return normalizeTaskRecord(await taskApi.get(taskId))
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to update checklist item.'))
    }
  },
)

export const addComment = createAsyncThunk(
  'tasks/createComment',
  async ({ taskId, content }, { rejectWithValue }) => {
    try {
      await taskApi.createComment(taskId, { content })
      return normalizeTaskRecord(await taskApi.get(taskId))
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to post comment.'))
    }
  },
)

export const updateComment = createAsyncThunk(
  'tasks/updateComment',
  async ({ taskId, commentId, content, updates }, { rejectWithValue }) => {
    try {
      await taskApi.updateComment(commentId, { content: updates?.content ?? content })
      return normalizeTaskRecord(await taskApi.get(taskId))
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to update comment.'))
    }
  },
)

export const deleteComment = createAsyncThunk(
  'tasks/deleteComment',
  async ({ taskId, commentId }, { rejectWithValue }) => {
    try {
      await taskApi.removeComment(commentId)
      return normalizeTaskRecord(await taskApi.get(taskId))
    } catch (error) {
      return rejectWithValue(taskThunkError(error, 'Unable to delete comment.'))
    }
  },
)

export function assignTask({ id, assignee }) {
  return updateTask({ id, updates: { assigneeId: assignee?.id || null } })
}

export function updateTaskStatus({ id, status }) {
  return updateTask({ id, updates: { status } })
}

const taskSlice = createSlice({
  name: 'tasks',
  initialState: [],
  reducers: {
    upsertTaskFromServer(state, action) {
      replaceTask(state, action.payload)
    },
    removeTaskFromServer(state, action) {
      return state.filter((task) => task.id !== action.payload)
    },
    replaceWorkspaceTasks(state, action) {
      const { workspaceId, tasks } = action.payload
      return [
        ...state.filter((task) => task.workspaceId !== workspaceId),
        ...tasks.map(normalizeTaskRecord),
      ]
    },
    clearTasks() {
      return []
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchWorkspaceTasks.fulfilled, (state, action) => {
        if (action.meta.requestId !== latestWorkspaceRequestId) return
        return action.payload.tasks
      })
      .addCase(addTask.fulfilled, (state, action) => {
        replaceTask(state, action.payload)
      })
      .addCase(updateTask.fulfilled, (state, action) => {
        replaceTask(state, action.payload)
      })
      .addCase(moveTask.fulfilled, (state, action) => {
        replaceTask(state, action.payload)
      })
      .addCase(deleteTask.fulfilled, (state, action) =>
        state.filter((task) => task.id !== action.payload),
      )
      .addCase(addSubtask.fulfilled, (state, action) => replaceTask(state, action.payload))
      .addCase(updateSubtask.fulfilled, (state, action) => replaceTask(state, action.payload))
      .addCase(deleteSubtask.fulfilled, (state, action) => replaceTask(state, action.payload))
      .addCase(toggleSubtask.fulfilled, (state, action) => replaceTask(state, action.payload))
      .addCase(addComment.fulfilled, (state, action) => replaceTask(state, action.payload))
      .addCase(updateComment.fulfilled, (state, action) => replaceTask(state, action.payload))
      .addCase(deleteComment.fulfilled, (state, action) => replaceTask(state, action.payload))
  },
})

export const {
  clearTasks,
  removeTaskFromServer,
  replaceWorkspaceTasks,
  upsertTaskFromServer,
} = taskSlice.actions

export default taskSlice.reducer
