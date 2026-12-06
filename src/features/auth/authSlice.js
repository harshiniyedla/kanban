import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit'
import { authApi } from '../../services/api.js'
import {
  clearAccessToken,
  getAccessToken,
  getApiErrorMessage,
  storeAccessToken,
} from '../../services/apiClient.js'

const REMEMBERED_EMAIL_KEY = 'kanban-remembered-email'

function getRememberedEmail() {
  try {
    return localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? ''
  } catch {
    return ''
  }
}

function setRememberedEmailStorage(email) {
  try {
    if (email) localStorage.setItem(REMEMBERED_EMAIL_KEY, email)
    else localStorage.removeItem(REMEMBERED_EMAIL_KEY)
  } catch {
    return
  }
}

function userState(user) {
  return {
    users: user ? [user] : [],
    currentUserId: user?.id ?? null,
  }
}

export const restoreSession = createAsyncThunk(
  'auth/restoreSession',
  async () => {
    if (!getAccessToken()) return { user: null }
    try {
      return { user: await authApi.currentUser() }
    } catch (error) {
      clearAccessToken()
      return { user: null, error: getApiErrorMessage(error, 'Unable to restore your session.') }
    }
  },
)

export const loginUser = createAsyncThunk(
  'auth/login',
  async ({ email, password, rememberMe = false }, { rejectWithValue }) => {
    try {
      const session = await authApi.login({ email: email.trim().toLowerCase(), password })
      storeAccessToken(session.accessToken, rememberMe)
      const normalizedEmail = rememberMe ? email.trim().toLowerCase() : ''
      setRememberedEmailStorage(normalizedEmail)
      return { user: session.user, rememberedEmail: normalizedEmail }
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to sign in.'))
    }
  },
)

export const registerUser = createAsyncThunk(
  'auth/register',
  async ({ name, email, password }, { rejectWithValue }) => {
    try {
      const session = await authApi.register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      })
      storeAccessToken(session.accessToken)
      return session.user
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to create the account.'))
    }
  },
)

export const logoutUser = createAsyncThunk('auth/logout', async () => {
  try {
    await authApi.logout()
  } finally {
    clearAccessToken()
  }
})

export const saveProfile = createAsyncThunk(
  'auth/saveProfile',
  async (details, { rejectWithValue }) => {
    try {
      return await authApi.updateProfile(details)
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to update your profile.'))
    }
  },
)

export const changePassword = createAsyncThunk(
  'auth/changePassword',
  async (details, { rejectWithValue }) => {
    try {
      await authApi.updatePassword(details)
      return true
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to change your password.'))
    }
  },
)

export const saveNotificationPreferences = createAsyncThunk(
  'auth/saveNotificationPreferences',
  async (details, { rejectWithValue }) => {
    try {
      return await authApi.updatePreferences(details)
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to update preferences.'))
    }
  },
)

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    users: [],
    currentUserId: null,
    rememberedEmail: getRememberedEmail(),
    status: 'loading',
    initialized: false,
    error: null,
  },
  reducers: {
    sessionExpired(state) {
      state.users = []
      state.currentUserId = null
      state.initialized = true
      state.status = 'idle'
      state.error = 'Your session expired. Please sign in again.'
    },
    clearAuthError(state) {
      state.error = null
    },
  },
  extraReducers(builder) {
    builder
      .addCase(restoreSession.pending, (state) => {
        state.status = 'loading'
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        Object.assign(state, userState(action.payload.user))
        state.initialized = true
        state.status = 'idle'
        state.error = action.payload.error ?? null
      })
      .addCase(loginUser.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        Object.assign(state, userState(action.payload.user))
        state.rememberedEmail = action.payload.rememberedEmail
        state.status = 'idle'
        state.initialized = true
        state.error = null
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.payload || action.error.message || 'Unable to sign in.'
      })
      .addCase(registerUser.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        Object.assign(state, userState(action.payload))
        state.status = 'idle'
        state.initialized = true
        state.error = null
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.payload || action.error.message || 'Unable to register.'
      })
      .addCase(logoutUser.fulfilled, clearSession)
      .addCase(logoutUser.rejected, clearSession)
      .addCase(saveProfile.fulfilled, (state, action) => {
        Object.assign(state, userState(action.payload))
      })
      .addCase(saveNotificationPreferences.fulfilled, (state, action) => {
        Object.assign(state, userState(action.payload))
      })
  },
})

function clearSession(state) {
  state.users = []
  state.currentUserId = null
  state.status = 'idle'
  state.initialized = true
  state.error = null
}

export const { clearAuthError, sessionExpired } = authSlice.actions

export const selectAuthState = (state) => state.auth
export const selectAuthenticatedUser = createSelector(
  [(state) => state.auth.users, (state) => state.auth.currentUserId],
  (users, currentUserId) => users.find((user) => user.id === currentUserId) ?? null,
)
export const selectIsAuthenticated = (state) =>
  Boolean(state.auth.currentUserId && state.auth.users.some((user) => user.id === state.auth.currentUserId))
export const selectRememberedEmail = (state) => state.auth.rememberedEmail
export const selectAuthStatus = (state) => state.auth.status

export default authSlice.reducer
