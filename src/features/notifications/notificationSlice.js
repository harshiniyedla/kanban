import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { notificationApi } from '../../services/api.js'
import { getApiErrorMessage } from '../../services/apiClient.js'

export const fetchNotifications = createAsyncThunk(
  'notifications/fetch',
  async (_, { rejectWithValue }) => {
    try {
      return await notificationApi.list()
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to load notifications.'))
    }
  },
)

export const markNotificationRead = createAsyncThunk(
  'notifications/read',
  async (id, { rejectWithValue }) => {
    try {
      await notificationApi.markRead(id)
      return id
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to update notification.'))
    }
  },
)

export const markAllNotificationsRead = createAsyncThunk(
  'notifications/readAll',
  async (_, { rejectWithValue }) => {
    try {
      return await notificationApi.markAllRead()
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to update notifications.'))
    }
  },
)

const notificationSlice = createSlice({
  name: 'notifications',
  initialState: { items: [], status: 'idle', error: null },
  reducers: {
    notificationReceived(state, action) {
      if (!action.payload?.id || state.items.some((item) => item.id === action.payload.id)) return
      state.items.unshift({ ...action.payload, readAt: null, live: true })
      state.items.length = Math.min(state.items.length, 100)
    },
    markLocalNotificationRead(state, action) {
      const notification = state.items.find((item) => item.id === action.payload)
      if (notification?.live) {
        notification.readAt = new Date().toISOString()
        notification.live = false
      }
    },
    clearNotifications(state) {
      state.items = []
      state.status = 'idle'
      state.error = null
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        const liveItems = state.items.filter((item) => item.live)
        const byId = new Map(action.payload.map((item) => [item.id, item]))
        liveItems.forEach((item) => byId.set(item.id, item))
        state.items = [...byId.values()].slice(0, 100)
        state.status = 'idle'
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.payload || action.error.message
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        const notification = state.items.find((item) => item.id === action.payload)
        if (notification) {
          notification.readAt = new Date().toISOString()
          notification.live = false
        }
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        const readAt = new Date().toISOString()
        state.items.forEach((notification) => {
          notification.readAt = notification.readAt ?? readAt
          notification.live = false
        })
      })
  },
})

export const {
  clearNotifications,
  markLocalNotificationRead,
  notificationReceived,
} = notificationSlice.actions
export const selectNotifications = (state) => state.notifications.items
export const selectUnreadNotificationCount = (state) =>
  state.notifications.items.filter((item) => !item.readAt).length
export default notificationSlice.reducer
