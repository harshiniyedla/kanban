import {
  AlertTriangle,
  Building2,
  MailPlus,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import InviteMemberModal from '../components/InviteMemberModal.jsx'
import {
  createWorkspace,
  deleteWorkspace,
  inviteWorkspaceMember,
  removeWorkspaceMember,
  selectCurrentUser,
  selectSelectedWorkspace,
  selectWorkspacePermissions,
  selectWorkspaces,
  updateWorkspaceMemberRole,
  updateWorkspaceName,
} from '../features/workspaces/workspaceSlice.js'
import { selectTasks } from '../features/tasks/taskSelectors.js'

function getInitials(name) {
  return String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function WorkspaceNameDialog({
  existingWorkspaces,
  mode,
  onClose,
  onSave,
  workspace,
}) {
  const dialogRef = useRef(null)
  const [name, setName] = useState(mode === 'edit' ? workspace.name : '')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()

    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    const normalizedName = name.trim()

    if (!normalizedName) {
      setError('Enter a workspace name.')
      return
    }
    if (
      existingWorkspaces.some(
        (item) =>
          item.id !== workspace?.id &&
          item.name.toLowerCase() === normalizedName.toLowerCase(),
      )
    ) {
      setError('A workspace with this name already exists.')
      return
    }

    setIsSaving(true)
    setError('')
    try {
      await onSave(normalizedName)
    } catch (saveError) {
      setError(typeof saveError === 'string' ? saveError : 'Unable to save workspace changes.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <dialog
      aria-labelledby="workspace-name-title"
      className="workspace-dialog"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      ref={dialogRef}
    >
      <div className="workspace-dialog-heading">
        <div className="workspace-dialog-icon">
          <Building2 aria-hidden="true" size={18} />
        </div>
        <button
          aria-label="Close workspace form"
          className="icon-button"
          onClick={onClose}
          type="button"
        >
          <X size={18} />
        </button>
      </div>
      <h2 id="workspace-name-title">
        {mode === 'edit' ? 'Edit workspace' : 'Create a workspace'}
      </h2>
      <p className="workspace-dialog-description">
        {mode === 'edit'
          ? 'Update the name shown to everyone in this workspace.'
          : 'Start a new workspace for a separate team or project.'}
      </p>
      <form className="workspace-dialog-form" noValidate onSubmit={handleSubmit}>
        <label>
          Workspace name
          <input
            aria-describedby={error ? 'workspace-name-error' : undefined}
            aria-invalid={Boolean(error)}
            autoFocus
            maxLength={60}
            onChange={(event) => {
              setName(event.target.value)
              setError('')
            }}
            placeholder="e.g. Marketing team"
            value={name}
          />
          {error && (
            <span className="field-error" id="workspace-name-error" role="alert">
              {error}
            </span>
          )}
        </label>
        <div className="workspace-dialog-actions">
          <button className="secondary-button" disabled={isSaving} onClick={onClose} type="button">
            Cancel
          </button>
          <button className="primary-button" disabled={isSaving} type="submit">
            {isSaving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Create workspace'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function DeleteWorkspaceDialog({ onClose, onDelete, taskCount, workspace }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [])

  return (
    <dialog
      aria-labelledby="delete-workspace-title"
      className="workspace-dialog workspace-delete-dialog"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      ref={dialogRef}
    >
      <div className="workspace-delete-icon">
        <AlertTriangle aria-hidden="true" size={20} />
      </div>
      <h2 id="delete-workspace-title">Delete this workspace?</h2>
      <p className="workspace-dialog-description">
        <strong>{workspace.name}</strong> and its {taskCount}{' '}
        {taskCount === 1 ? 'task' : 'tasks'} will be permanently deleted. This
        action cannot be undone.
      </p>
      <div className="workspace-dialog-actions">
        <button className="secondary-button" onClick={onClose} type="button">
          Cancel
        </button>
        <button className="danger-button" onClick={onDelete} type="button">
          Delete workspace
        </button>
      </div>
    </dialog>
  )
}

export default function WorkspaceMembers() {
  const dispatch = useDispatch()
  const workspace = useSelector(selectSelectedWorkspace)
  const workspaces = useSelector(selectWorkspaces)
  const currentUser = useSelector(selectCurrentUser)
  const permissions = useSelector(selectWorkspacePermissions)
  const tasks = useSelector(selectTasks)
  const [workspaceDialog, setWorkspaceDialog] = useState(null)
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [operationError, setOperationError] = useState('')

  if (!permissions.canManageWorkspaceMembers) {
    return (
      <section className="page-section workspace-members-page">
        <div className="page-heading">
          <div>
            <p className="eyebrow">Workspace</p>
            <h2>Workspace Members</h2>
            <p className="page-description">
              Manage members, invitations, and workspace roles.
            </p>
          </div>
        </div>
        <div className="workspace-access-denied" role="alert">
          <span className="workspace-access-icon">
            <ShieldCheck aria-hidden="true" size={22} />
          </span>
          <div>
            <h3>Admin access required</h3>
            <p>
              Your role in {workspace?.name ?? 'this workspace'} is Member.
              Only workspace Admins can manage members or workspace settings.
            </p>
            <p className="workspace-access-note">
              Workspace access is checked by the API for every management request.
            </p>
          </div>
        </div>
      </section>
    )
  }

  const adminCount = workspace.members.filter(
    (member) => member.role === 'Admin',
  ).length

  async function handleWorkspaceSave(name) {
    setOperationError('')
    if (workspaceDialog.mode === 'edit') {
      await dispatch(updateWorkspaceName({ id: workspace.id, name })).unwrap()
    } else {
      await dispatch(createWorkspace({ name })).unwrap()
    }
    setWorkspaceDialog(null)
  }

  async function handleDeleteWorkspace() {
    setOperationError('')
    try {
      await dispatch(deleteWorkspace(workspace.id)).unwrap()
      setIsDeleteOpen(false)
    } catch (error) {
      setOperationError(typeof error === 'string' ? error : 'Unable to delete this workspace.')
    }
  }

  async function handleInvite(email) {
    return dispatch(inviteWorkspaceMember({ workspaceId: workspace.id, email })).unwrap()
  }

  async function handleMemberRoleChange(memberId, role) {
    setOperationError('')
    try {
      await dispatch(updateWorkspaceMemberRole({
        workspaceId: workspace.id,
        memberId,
        role,
      })).unwrap()
    } catch (error) {
      setOperationError(typeof error === 'string' ? error : 'Unable to update member role.')
    }
  }

  async function handleMemberRemoval(memberId) {
    setOperationError('')
    try {
      await dispatch(removeWorkspaceMember({
        workspaceId: workspace.id,
        memberId,
      })).unwrap()
    } catch (error) {
      setOperationError(typeof error === 'string' ? error : 'Unable to remove this member.')
    }
  }

  return (
    <section className="page-section workspace-members-page">
      <div className="page-heading workspace-members-heading">
        <div>
          <p className="eyebrow">Workspace settings</p>
          <h2>Members &amp; workspaces</h2>
          <p className="page-description">
            Manage the people and access levels in {workspace.name}.
          </p>
        </div>
        <button
          className="primary-button"
          onClick={() => setWorkspaceDialog({ mode: 'create' })}
          type="button"
        >
          <Plus aria-hidden="true" size={16} />
          New workspace
        </button>
      </div>

      <section
        aria-labelledby="current-workspace-heading"
        className="workspace-summary-card"
      >
        <div className="workspace-summary-main">
          <span className="workspace-summary-icon">
            <Building2 aria-hidden="true" size={21} />
          </span>
          <div>
            <p className="workspace-summary-label">Current workspace</p>
            <h3 id="current-workspace-heading">{workspace.name}</h3>
            <p>
              {workspace.members.length} members · {tasks.length} tasks
            </p>
          </div>
        </div>
        <div className="workspace-summary-actions">
          <span className="role-badge role-badge-admin">
            <ShieldCheck aria-hidden="true" size={13} />
            {permissions.role}
          </span>
          <button
            aria-label={`Edit ${workspace.name}`}
            className="secondary-button"
            onClick={() => setWorkspaceDialog({ mode: 'edit' })}
            type="button"
          >
            <Pencil aria-hidden="true" size={14} />
            Edit name
          </button>
          <button
            className="danger-outline-button"
            disabled={workspaces.length <= 1}
            onClick={() => setIsDeleteOpen(true)}
            type="button"
          >
            <Trash2 aria-hidden="true" size={14} />
            Delete
          </button>
        </div>
      </section>

      {operationError && <p className="form-submit-error" role="alert">{operationError}</p>}

      <section aria-labelledby="workspace-members-heading" className="workspace-members-card">
        <div className="workspace-members-card-heading">
          <div>
            <div className="workspace-members-title">
              <Users aria-hidden="true" size={18} />
              <h3 id="workspace-members-heading">Members</h3>
              <span className="workspace-member-count">{workspace.members.length}</span>
            </div>
            <p>Manage roles and invite people to collaborate.</p>
          </div>
          <button
            className="secondary-button"
            onClick={() => setIsInviteOpen(true)}
            type="button"
          >
            <MailPlus aria-hidden="true" size={15} />
            Invite member
          </button>
        </div>

        <div className="workspace-member-list">
          {workspace.members.map((member) => {
            const isCurrentUser = member.id === currentUser.id
            const isLastAdmin = member.role === 'Admin' && adminCount <= 1

            return (
              <article className="workspace-member-row" key={member.id}>
                <span className="workspace-member-avatar">
                  {member.avatar ? (
                    <img alt="" src={member.avatar} />
                  ) : (
                    getInitials(member.name)
                  )}
                </span>
                <div className="workspace-member-details">
                  <strong>
                    {member.name}
                    {isCurrentUser && <span className="you-label">You</span>}
                  </strong>
                  <span>{member.email}</span>
                </div>
                {member.status === 'Invited' && (
                  <span className="invite-status-badge">Invite sent</span>
                )}
                <label className="workspace-role-control">
                  <span className="sr-only">Role for {member.name}</span>
                  <select
                    aria-label={`Role for ${member.name}`}
                    disabled={isCurrentUser || isLastAdmin || member.status === 'Invited'}
                    onChange={(event) => handleMemberRoleChange(member.id, event.target.value)}
                    value={member.role}
                  >
                    <option>Admin</option>
                    <option>Member</option>
                  </select>
                </label>
                <span
                  className={`role-badge ${
                    member.role === 'Admin'
                      ? 'role-badge-admin'
                      : 'role-badge-member'
                  }`}
                >
                  {member.role === 'Admin' ? (
                    <ShieldCheck aria-hidden="true" size={13} />
                  ) : (
                    <UserRound aria-hidden="true" size={13} />
                  )}
                  {member.role}
                </span>
                <button
                  aria-label={`Remove ${member.name}`}
                  className="icon-button workspace-member-remove"
                  disabled={isCurrentUser || isLastAdmin || member.status === 'Invited'}
                  onClick={() => handleMemberRemoval(member.id)}
                  title={
                    isLastAdmin
                      ? 'A workspace must have at least one Admin'
                      : undefined
                  }
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={15} />
                </button>
              </article>
            )
          })}
        </div>
        {workspace.members.length === 0 && (
          <div className="workspace-members-empty">
            <Users aria-hidden="true" size={20} />
            <p>No members yet. Invite someone to get started.</p>
          </div>
        )}
      </section>

      <p className="workspace-permission-disclaimer">
        Workspace Admin and Member permissions are enforced by the backend API.
      </p>

      {workspaceDialog && (
        <WorkspaceNameDialog
          existingWorkspaces={workspaces}
          mode={workspaceDialog.mode}
          onClose={() => setWorkspaceDialog(null)}
          onSave={handleWorkspaceSave}
          workspace={workspace}
        />
      )}
      {isInviteOpen && (
        <InviteMemberModal
          existingEmails={workspace.members.map((member) =>
            member.email.toLowerCase(),
          )}
          onClose={() => setIsInviteOpen(false)}
          onInvite={handleInvite}
        />
      )}
      {isDeleteOpen && (
        <DeleteWorkspaceDialog
          onClose={() => setIsDeleteOpen(false)}
          onDelete={handleDeleteWorkspace}
          taskCount={tasks.length}
          workspace={workspace}
        />
      )}
    </section>
  )
}
