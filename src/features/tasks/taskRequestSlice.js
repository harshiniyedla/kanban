import { createSlice } from '@reduxjs/toolkit'
import { clearTasks, fetchWorkspaceTasks } from './taskSlice.js'

const taskRequestSlice = createSlice({
  name: 'taskRequest',
  initialState: { status: 'idle', workspaceId: null, requestId: null, error: null },
  reducers: {
    clearTaskRequest(state) {
      state.status = 'idle'
      state.workspaceId = null
      state.requestId = null
      state.error = null
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchWorkspaceTasks.pending, (state, action) => {
        state.status = 'loading'
        state.workspaceId = action.meta.arg
        state.requestId = action.meta.requestId
        state.error = null
      })
      .addCase(fetchWorkspaceTasks.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'idle'
        state.workspaceId = action.payload.workspaceId
        state.requestId = null
      })
      .addCase(fetchWorkspaceTasks.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'idle'
        state.requestId = null
        state.error = action.payload || action.error.message
      })
      .addCase(clearTasks, (state) => {
        state.status = 'idle'
        state.workspaceId = null
        state.requestId = null
        state.error = null
      })
  },
})

export const { clearTaskRequest } = taskRequestSlice.actions
export default taskRequestSlice.reducer
