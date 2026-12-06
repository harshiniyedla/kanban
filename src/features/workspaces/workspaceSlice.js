import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit'
import { selectAuthenticatedUser } from '../auth/authSlice.js'
import { getApiErrorMessage } from '../../services/apiClient.js'
import { workspaceApi } from '../../services/api.js'

const SELECTED_WORKSPACE_KEY = 'kanban-selected-workspace'

function fromApiMember(member) {
  return {
    ...member,
    role: member.role === 'ADMIN' ? 'Admin' : 'Member',
    avatar: member.avatar ?? '',
    status: member.status === 'Invited' ? 'Invited' : 'Active',
  }
}

function fromApiWorkspace(workspace) {
  return {
    ...workspace,
    role: workspace.role === 'ADMIN' ? 'Admin' : 'Member',
    members: (workspace.members ?? []).map(fromApiMember),
  }
}

function savedWorkspaceId() {
  try {
    return localStorage.getItem(SELECTED_WORKSPACE_KEY)
  } catch {
    return null
  }
}

export function persistSelectedWorkspaceId(workspaceId) {
  try {
    if (workspaceId) localStorage.setItem(SELECTED_WORKSPACE_KEY, workspaceId)
    else localStorage.removeItem(SELECTED_WORKSPACE_KEY)
  } catch {
    return
  }
}

export const fetchWorkspaces = createAsyncThunk(
  'workspaces/fetch',
  async (_, { rejectWithValue }) => {
    try {
      return (await workspaceApi.list()).map(fromApiWorkspace)
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to load workspaces.'))
    }
  },
)

export const createWorkspace = createAsyncThunk(
  'workspaces/create',
  async ({ name }, { rejectWithValue }) => {
    try {
      return fromApiWorkspace(await workspaceApi.create({ name: name.trim() }))
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to create workspace.'))
    }
  },
)

export const updateWorkspaceName = createAsyncThunk(
  'workspaces/update',
  async ({ id, name }, { rejectWithValue }) => {
    try {
      return fromApiWorkspace(await workspaceApi.update(id, { name: name.trim() }))
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to update workspace.'))
    }
  },
)

export const deleteWorkspace = createAsyncThunk(
  'workspaces/delete',
  async (workspaceId, { rejectWithValue }) => {
    try {
      await workspaceApi.remove(workspaceId)
      return workspaceId
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to delete workspace.'))
    }
  },
)

export const inviteWorkspaceMember = createAsyncThunk(
  'workspaces/invite',
  async ({ workspaceId, email }, { rejectWithValue }) => {
    try {
      const invitation = await workspaceApi.invite(workspaceId, { email })
      const members = await workspaceApi.members(workspaceId)
      return {
        workspaceId,
        members: members.map(fromApiMember),
        invitation,
      }
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to invite this member.'))
    }
  },
)

export const updateWorkspaceMemberRole = createAsyncThunk(
  'workspaces/updateMemberRole',
  async ({ workspaceId, memberId, role }, { rejectWithValue }) => {
    try {
      const updated = await workspaceApi.updateRole(
        workspaceId,
        memberId,
        role === 'Admin' ? 'ADMIN' : 'MEMBER',
      )
      return { workspaceId, member: fromApiMember(updated) }
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to update member role.'))
    }
  },
)

export const removeWorkspaceMember = createAsyncThunk(
  'workspaces/removeMember',
  async ({ workspaceId, memberId }, { rejectWithValue }) => {
    try {
      await workspaceApi.removeMember(workspaceId, memberId)
      return { workspaceId, memberId }
    } catch (error) {
      return rejectWithValue(getApiErrorMessage(error, 'Unable to remove workspace member.'))
    }
  },
)

export const acceptWorkspaceInvite = createAsyncThunk(
  'workspaces/acceptInvitation',
  async (token, { dispatch, rejectWithValue }) => {
    try {
      const result = await workspaceApi.acceptInvitation(token)
      await dispatch(fetchWorkspaces()).unwrap()
      return result
    } catch (error) {
      return rejectWithValue(
        typeof error === 'string'
          ? error
          : getApiErrorMessage(error, 'Unable to accept invitation.'),
      )
    }
  },
)

const workspaceSlice = createSlice({
  name: 'workspaces',
  initialState: {
    workspaces: [],
    selectedWorkspaceId: null,
    currentUserId: null,
    status: 'idle',
    error: null,
    lastInvitation: null,
  },
  reducers: {
    selectWorkspace(state, action) {
      if (state.workspaces.some((workspace) => workspace.id === action.payload)) {
        state.selectedWorkspaceId = action.payload
      }
    },
    clearWorkspaceError(state) {
      state.error = null
    },
    clearLastInvitation(state) {
      state.lastInvitation = null
    },
    resetWorkspaces(state) {
      state.workspaces = []
      state.selectedWorkspaceId = null
      state.currentUserId = null
      state.status = 'idle'
      state.error = null
      state.lastInvitation = null
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchWorkspaces.pending, setPending)
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.workspaces = action.payload
        const preferredId = savedWorkspaceId()
        state.selectedWorkspaceId = action.payload.some((item) => item.id === preferredId)
          ? preferredId
          : action.payload[0]?.id ?? null
        state.currentUserId = action.payload[0]?.members?.[0]?.id ?? null
        state.status = 'idle'
        state.error = null
      })
      .addCase(fetchWorkspaces.rejected, setRejected)
      .addCase(createWorkspace.pending, setPending)
      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.workspaces.push(action.payload)
        state.selectedWorkspaceId = action.payload.id
        state.status = 'idle'
        state.error = null
      })
      .addCase(createWorkspace.rejected, setRejected)
      .addCase(updateWorkspaceName.pending, setPending)
      .addCase(updateWorkspaceName.fulfilled, (state, action) => {
        replaceWorkspace(state, action.payload)
        state.status = 'idle'
        state.error = null
      })
      .addCase(updateWorkspaceName.rejected, setRejected)
      .addCase(deleteWorkspace.pending, setPending)
      .addCase(deleteWorkspace.fulfilled, (state, action) => {
        state.workspaces = state.workspaces.filter(({ id }) => id !== action.payload)
        if (state.selectedWorkspaceId === action.payload) {
          state.selectedWorkspaceId = state.workspaces[0]?.id ?? null
        }
        state.status = 'idle'
        state.error = null
      })
      .addCase(deleteWorkspace.rejected, setRejected)
      .addCase(inviteWorkspaceMember.pending, setPending)
      .addCase(inviteWorkspaceMember.fulfilled, (state, action) => {
        const workspace = state.workspaces.find((item) => item.id === action.payload.workspaceId)
        if (workspace) workspace.members = action.payload.members
        state.lastInvitation = action.payload.invitation
        state.status = 'idle'
        state.error = null
      })
      .addCase(inviteWorkspaceMember.rejected, setRejected)
      .addCase(updateWorkspaceMemberRole.pending, setPending)
      .addCase(updateWorkspaceMemberRole.fulfilled, (state, action) => {
        const workspace = state.workspaces.find((item) => item.id === action.payload.workspaceId)
        const memberIndex = workspace?.members.findIndex(
          (item) => item.id === action.payload.member.id,
        )
        if (workspace && memberIndex >= 0) workspace.members[memberIndex] = action.payload.member
        state.status = 'idle'
        state.error = null
      })
      .addCase(updateWorkspaceMemberRole.rejected, setRejected)
      .addCase(removeWorkspaceMember.pending, setPending)
      .addCase(removeWorkspaceMember.fulfilled, (state, action) => {
        const workspace = state.workspaces.find((item) => item.id === action.payload.workspaceId)
        if (workspace) {
          workspace.members = workspace.members.filter((member) => member.id !== action.payload.memberId)
        }
        state.status = 'idle'
        state.error = null
      })
      .addCase(removeWorkspaceMember.rejected, setRejected)
  },
})

function setPending(state) {
  state.status = 'loading'
  state.error = null
}

function setRejected(state, action) {
  state.status = 'idle'
  state.error = action.payload || action.error.message || 'The workspace request failed.'
}

function replaceWorkspace(state, workspace) {
  const index = state.workspaces.findIndex((item) => item.id === workspace.id)
  if (index >= 0) state.workspaces[index] = workspace
}

export const {
  clearLastInvitation,
  clearWorkspaceError,
  resetWorkspaces,
  selectWorkspace,
} =
  workspaceSlice.actions

export const selectWorkspaceState = (state) => state.workspaces
export const selectWorkspaces = (state) => state.workspaces.workspaces
export const selectSelectedWorkspaceId = (state) =>
  state.workspaces?.selectedWorkspaceId ?? null

export const selectSelectedWorkspace = createSelector(
  [selectWorkspaces, selectSelectedWorkspaceId],
  (workspaces, selectedWorkspaceId) =>
    workspaces.find((workspace) => workspace.id === selectedWorkspaceId) ?? null,
)

export const selectCurrentUser = (state) =>
  selectAuthenticatedUser(state) ?? { id: '', name: 'Workspace user', email: '' }

export const selectCurrentWorkspaceRole = createSelector(
  [selectSelectedWorkspace],
  (workspace) => workspace?.role ?? 'Member',
)

export const selectWorkspacePermissions = createSelector(
  [selectCurrentWorkspaceRole],
  (role) => ({
    role,
    canCreateTasks: true,
    canUpdateTasks: true,
    canDeleteTasks: role === 'Admin',
    canManageWorkspaceMembers: role === 'Admin',
    canEditWorkspace: role === 'Admin',
    canDeleteWorkspace: role === 'Admin',
  }),
)

export default workspaceSlice.reducer
