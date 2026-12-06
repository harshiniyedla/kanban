import { Mail, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function InviteMemberModal({
  existingEmails,
  onClose,
  onInvite,
}) {
  const dialogRef = useRef(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [invitationUrl, setInvitationUrl] = useState('')
  const [isSending, setIsSending] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()

    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    const normalizedEmail = email.trim().toLowerCase()

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError('Enter a valid email address.')
      return
    }
    if (existingEmails.includes(normalizedEmail)) {
      setError('This person is already a member or has been invited.')
      return
    }

    setIsSending(true)
    setError('')
    try {
      const invitation = await onInvite(normalizedEmail)
      setInvitationUrl(invitation.invitationUrl)
    } catch (requestError) {
      setError(typeof requestError === 'string' ? requestError : 'Unable to create this invitation.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <dialog
      aria-labelledby="invite-member-title"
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
          <Mail aria-hidden="true" size={18} />
        </div>
        <button
          aria-label="Close invite dialog"
          className="icon-button"
          onClick={onClose}
          type="button"
        >
          <X size={18} />
        </button>
      </div>
      <h2 id="invite-member-title">Invite a workspace member</h2>
      <p className="workspace-dialog-description">
        Create a Member invitation link for this email. Email delivery is not configured.
      </p>
      {invitationUrl ? (
        <div className="workspace-dialog-form">
          <label>
            Invitation link
            <input aria-label="Invitation link" readOnly value={invitationUrl} />
          </label>
          <p className="workspace-dialog-description">
            Share this link with {email.trim().toLowerCase()}. It expires in seven days.
          </p>
          <div className="workspace-dialog-actions">
            <button className="secondary-button" onClick={onClose} type="button">
              Close
            </button>
            <button
              className="primary-button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(invitationUrl)
                } catch {
                  setError('Unable to copy the invitation link. Select and copy it manually.')
                }
              }}
              type="button"
            >
              Copy link
            </button>
          </div>
          {error && <span className="field-error" role="alert">{error}</span>}
        </div>
      ) : (
      <form className="workspace-dialog-form" noValidate onSubmit={handleSubmit}>
        <label>
          Email address
          <input
            aria-describedby={error ? 'invite-email-error' : undefined}
            aria-invalid={Boolean(error)}
            autoFocus
            autoComplete="email"
            onChange={(event) => {
              setEmail(event.target.value)
              setError('')
            }}
            placeholder="name@example.com"
            type="email"
            value={email}
          />
          {error && (
            <span className="field-error" id="invite-email-error" role="alert">
              {error}
            </span>
          )}
        </label>
        <div className="workspace-dialog-actions">
          <button className="secondary-button" disabled={isSending} onClick={onClose} type="button">
            Cancel
          </button>
          <button className="primary-button" disabled={isSending} type="submit">
            {isSending ? 'Creating invite…' : 'Create invite'}
          </button>
        </div>
      </form>
      )}
    </dialog>
  )
}
