import { useState } from 'react'
import { LogOut, Save, ShieldCheck, UserRound } from 'lucide-react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import {
  changePassword,
  logoutUser,
  saveNotificationPreferences,
  saveProfile,
} from '../features/auth/authSlice.js'
import {
  selectCurrentUser,
  selectSelectedWorkspace,
  selectWorkspacePermissions,
  updateWorkspaceName,
} from '../features/workspaces/workspaceSlice.js'

export default function Settings() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const user = useSelector(selectCurrentUser)
  const workspace = useSelector(selectSelectedWorkspace)
  const { canEditWorkspace } = useSelector(selectWorkspacePermissions)
  const [profile, setProfile] = useState({ name: user.name, email: user.email })
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [preferences, setPreferences] = useState({
    emailNotifications: Boolean(user.emailNotifications),
    inAppNotifications: user.inAppNotifications !== false,
  })
  const [workspaceNameDrafts, setWorkspaceNameDrafts] = useState({})
  const workspaceName = workspaceNameDrafts[workspace?.id] ?? workspace?.name ?? ''
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function startSave() {
    setIsSaving(true)
    setError('')
    setMessage('')
  }

  function finishSave(successMessage) {
    setMessage(successMessage)
    setIsSaving(false)
  }

  async function handleProfileSave(event) {
    event.preventDefault()
    if (!profile.name.trim() || !profile.email.trim()) {
      setError('Name and email are required.')
      return
    }
    startSave()
    try {
      await dispatch(saveProfile({
        name: profile.name.trim(),
        email: profile.email.trim().toLowerCase(),
      })).unwrap()
      finishSave('Profile information updated.')
    } catch (requestError) {
      setError(typeof requestError === 'string' ? requestError : 'Unable to update profile.')
      setIsSaving(false)
    }
  }

  async function handlePasswordSave(event) {
    event.preventDefault()
    if (password.newPassword.length < 10) {
      setError('Use a new password with at least 10 characters.')
      return
    }
    if (password.newPassword !== password.confirmPassword) {
      setError('The new passwords do not match.')
      return
    }
    startSave()
    try {
      await dispatch(changePassword({
        currentPassword: password.currentPassword,
        newPassword: password.newPassword,
      })).unwrap()
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' })
      finishSave('Password changed successfully.')
    } catch (requestError) {
      setError(typeof requestError === 'string' ? requestError : 'Unable to change password.')
      setIsSaving(false)
    }
  }

  async function handlePreferencesSave(event) {
    event.preventDefault()
    startSave()
    try {
      await dispatch(saveNotificationPreferences(preferences)).unwrap()
      finishSave('Notification preferences saved.')
    } catch (requestError) {
      setError(typeof requestError === 'string' ? requestError : 'Unable to save preferences.')
      setIsSaving(false)
    }
  }

  async function handleWorkspaceSave(event) {
    event.preventDefault()
    if (!workspace?.id || !workspaceName.trim()) {
      setError('Enter a workspace name.')
      return
    }
    startSave()
    try {
      await dispatch(updateWorkspaceName({ id: workspace.id, name: workspaceName.trim() })).unwrap()
      finishSave('Workspace settings saved.')
    } catch (requestError) {
      setError(typeof requestError === 'string' ? requestError : 'Unable to update workspace.')
      setIsSaving(false)
    }
  }

  async function handleLogout() {
    await dispatch(logoutUser())
    navigate('/login', { replace: true })
  }

  return (
    <section className="page-section settings-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Preferences</p>
          <h2>Settings</h2>
          <p className="page-description">Manage your profile, account security, and workspace preferences.</p>
        </div>
      </div>

      {message && <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{message}</p>}
      {error && <p className="form-submit-error" role="alert">{error}</p>}

      <div className="grid gap-5 xl:grid-cols-2">
        <section aria-labelledby="profile-settings-heading" className="dashboard-panel p-5">
          <div className="mb-5 flex items-center gap-3">
            <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600"><UserRound aria-hidden="true" size={18} /></span>
            <div><h3 className="font-semibold" id="profile-settings-heading">Profile information</h3><p className="text-sm text-slate-500">Update how your team sees you.</p></div>
          </div>
          <form className="grid gap-4" onSubmit={handleProfileSave}>
            <label className="grid gap-1 text-sm font-medium text-slate-700">Full name
              <input autoComplete="name" className="rounded-lg border border-slate-200 p-2.5" maxLength={120} onChange={(event) => setProfile({ ...profile, name: event.target.value })} required value={profile.name} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-slate-700">Email address
              <input autoComplete="email" className="rounded-lg border border-slate-200 p-2.5" maxLength={254} onChange={(event) => setProfile({ ...profile, email: event.target.value })} required type="email" value={profile.email} />
            </label>
            <button className="primary-button w-fit" disabled={isSaving} type="submit"><Save aria-hidden="true" size={15} /> Save profile</button>
          </form>
        </section>

        <section aria-labelledby="password-settings-heading" className="dashboard-panel p-5">
          <div className="mb-5 flex items-center gap-3">
            <span className="rounded-lg bg-violet-50 p-2 text-violet-600"><ShieldCheck aria-hidden="true" size={18} /></span>
            <div><h3 className="font-semibold" id="password-settings-heading">Change password</h3><p className="text-sm text-slate-500">Use at least 10 characters.</p></div>
          </div>
          <form className="grid gap-4" onSubmit={handlePasswordSave}>
            <label className="grid gap-1 text-sm font-medium text-slate-700">Current password
              <input autoComplete="current-password" className="rounded-lg border border-slate-200 p-2.5" onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} required type="password" value={password.currentPassword} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-slate-700">New password
              <input autoComplete="new-password" className="rounded-lg border border-slate-200 p-2.5" minLength={10} onChange={(event) => setPassword({ ...password, newPassword: event.target.value })} required type="password" value={password.newPassword} />
            </label>
            <label className="grid gap-1 text-sm font-medium text-slate-700">Confirm new password
              <input autoComplete="new-password" className="rounded-lg border border-slate-200 p-2.5" onChange={(event) => setPassword({ ...password, confirmPassword: event.target.value })} required type="password" value={password.confirmPassword} />
            </label>
            <button className="primary-button w-fit" disabled={isSaving} type="submit"><ShieldCheck aria-hidden="true" size={15} /> Update password</button>
          </form>
        </section>

        <section aria-labelledby="notification-settings-heading" className="dashboard-panel p-5">
          <div className="mb-5"><h3 className="font-semibold" id="notification-settings-heading">Notifications</h3><p className="text-sm text-slate-500">Choose which updates you want to receive.</p></div>
          <form className="grid gap-4" onSubmit={handlePreferencesSave}>
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input checked={preferences.inAppNotifications} onChange={(event) => setPreferences({ ...preferences, inAppNotifications: event.target.checked })} type="checkbox" />
              <span><strong className="block">In-app notifications</strong><span className="text-slate-500">Task changes and workspace activity.</span></span>
            </label>
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input checked={preferences.emailNotifications} onChange={(event) => setPreferences({ ...preferences, emailNotifications: event.target.checked })} type="checkbox" />
              <span><strong className="block">Email notifications</strong><span className="text-slate-500">Email delivery is not configured in this deployment.</span></span>
            </label>
            <button className="primary-button w-fit" disabled={isSaving} type="submit"><Save aria-hidden="true" size={15} /> Save preferences</button>
          </form>
        </section>

        <section aria-labelledby="workspace-settings-heading" className="dashboard-panel p-5">
          <div className="mb-5"><h3 className="font-semibold" id="workspace-settings-heading">Workspace settings</h3><p className="text-sm text-slate-500">Current workspace: {workspace?.name ?? 'Loading…'}</p></div>
          {canEditWorkspace ? (
            <form className="grid gap-4" onSubmit={handleWorkspaceSave}>
              <label className="grid gap-1 text-sm font-medium text-slate-700">Workspace name
                <input className="rounded-lg border border-slate-200 p-2.5" maxLength={60} onChange={(event) => setWorkspaceNameDrafts({ ...workspaceNameDrafts, [workspace.id]: event.target.value })} required value={workspaceName} />
              </label>
              <button className="primary-button w-fit" disabled={isSaving} type="submit"><Save aria-hidden="true" size={15} /> Save workspace</button>
            </form>
          ) : (
            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600" role="status">Only workspace Admins can update workspace settings.</p>
          )}
        </section>
      </div>

      <section aria-labelledby="account-settings-heading" className="dashboard-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div><h3 className="font-semibold" id="account-settings-heading">Account</h3><p className="text-sm text-slate-500">Sign out from this device.</p></div>
        <button className="danger-outline-button" onClick={handleLogout} type="button"><LogOut aria-hidden="true" size={15} /> Log out</button>
      </section>
    </section>
  )
}
