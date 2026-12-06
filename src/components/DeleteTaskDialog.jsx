import { AlertTriangle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { deleteTask } from '../features/tasks/taskSlice'
import { selectWorkspacePermissions } from '../features/workspaces/workspaceSlice.js'

export default function DeleteTaskDialog({ taskId, taskTitle, onClose }) {
  const dispatch = useDispatch()
  const { canDeleteTasks } = useSelector(selectWorkspacePermissions)
  const dialogRef = useRef(null)
  const deletingRef = useRef(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
    }

    return () => {
      if (dialog?.open) {
        dialog.close()
      }
    }
  }, [])

  function closeIfAllowed() {
    if (!deletingRef.current) {
      onClose()
    }
  }

  function handleCancel(event) {
    event.preventDefault()
    closeIfAllowed()
  }

  async function handleDelete() {
    if (deletingRef.current) return
    if (!canDeleteTasks) {
      setDeleteError('Only workspace Admins can delete tasks.')
      return
    }

    deletingRef.current = true
    setIsDeleting(true)
    setDeleteError('')

    try {
      await dispatch(deleteTask(taskId)).unwrap()
      onClose()
    } catch (error) {
      deletingRef.current = false
      setIsDeleting(false)
      setDeleteError(
        typeof error === 'string'
          ? error
          : error instanceof Error
            ? error.message
            : 'Unable to delete this task.',
      )
    }
  }

  return (
    <dialog
      aria-labelledby="delete-task-title"
      className="delete-task-dialog"
      onCancel={handleCancel}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          closeIfAllowed()
        }
      }}
      ref={dialogRef}
    >
      <div className="delete-task-icon">
        <AlertTriangle aria-hidden="true" size={20} />
      </div>
      <h2 id="delete-task-title">Delete this task?</h2>
      <p>
        “{taskTitle}” will be permanently removed from your board. This action
        cannot be undone.
      </p>
      {deleteError && (
        <p className="form-submit-error" role="alert">
          {deleteError}
        </p>
      )}
      {!canDeleteTasks && (
        <p className="form-submit-error" role="alert">
          Only workspace Admins can delete tasks.
        </p>
      )}
      <div className="task-form-actions">
        <button
          className="secondary-button"
          disabled={isDeleting}
          onClick={closeIfAllowed}
          type="button"
        >
          Cancel
        </button>
        <button
          className="danger-button"
          disabled={isDeleting || !canDeleteTasks}
          onClick={handleDelete}
          type="button"
        >
          {isDeleting ? 'Deleting...' : 'Delete task'}
        </button>
      </div>
    </dialog>
  )
}
