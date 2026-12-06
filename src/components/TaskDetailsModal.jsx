import {
  CalendarDays,
  Check,
  CheckSquare,
  Clock3,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import RichTextContent from './RichTextContent'
import SubtaskProgress from './SubtaskProgress'
import {
  addComment,
  addSubtask,
  deleteComment,
  deleteSubtask,
  toggleSubtask,
  updateComment,
  updateSubtask,
} from '../features/tasks/taskSlice'
import {
  selectCurrentUser,
  selectWorkspacePermissions,
} from '../features/workspaces/workspaceSlice.js'

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

function formatDate(value) {
  if (!value) return 'No due date'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value)
  return Number.isNaN(date.getTime()) ? 'Invalid date' : dateFormatter.format(date)
}

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormatter.format(date)
}

function getInitials(name) {
  return String(name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export default function TaskDetailsModal({ task, onClose, onEdit, onDelete }) {
  const dispatch = useDispatch()
  const currentUser = useSelector(selectCurrentUser)
  const { canDeleteTasks } = useSelector(selectWorkspacePermissions)
  const dialogRef = useRef(null)
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [editingSubtaskId, setEditingSubtaskId] = useState(null)
  const [editingSubtaskTitle, setEditingSubtaskTitle] = useState('')
  const [newComment, setNewComment] = useState('')
  const [editingCommentId, setEditingCommentId] = useState(null)
  const [editingCommentContent, setEditingCommentContent] = useState('')
  const [subtaskError, setSubtaskError] = useState('')
  const [commentError, setCommentError] = useState('')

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

  function handleCancel(event) {
    event.preventDefault()
    onClose()
  }

  async function handleAddSubtask(event) {
    event.preventDefault()
    const title = newSubtaskTitle.trim()
    if (!title) {
      setSubtaskError('Enter a checklist item before adding it.')
      return
    }

    try {
      await dispatch(addSubtask({ taskId: task.id, title })).unwrap()
      setNewSubtaskTitle('')
      setSubtaskError('')
    } catch (error) {
      setSubtaskError(typeof error === 'string' ? error : 'Unable to add checklist item.')
    }
  }

  async function handleUpdateSubtask(event, subtaskId) {
    event.preventDefault()
    const title = editingSubtaskTitle.trim()
    if (!title) {
      setSubtaskError('Checklist item titles cannot be empty.')
      return
    }

    try {
      await dispatch(updateSubtask({ taskId: task.id, subtaskId, updates: { title } })).unwrap()
      setEditingSubtaskId(null)
      setEditingSubtaskTitle('')
      setSubtaskError('')
    } catch (error) {
      setSubtaskError(typeof error === 'string' ? error : 'Unable to update checklist item.')
    }
  }

  async function handleAddComment(event) {
    event.preventDefault()
    const content = newComment.trim()
    if (!content) {
      setCommentError('Write a comment before posting it.')
      return
    }

    try {
      await dispatch(addComment({ taskId: task.id, content })).unwrap()
      setNewComment('')
      setCommentError('')
    } catch (error) {
      setCommentError(typeof error === 'string' ? error : 'Unable to post comment.')
    }
  }

  async function handleUpdateComment(event, commentId) {
    event.preventDefault()
    const content = editingCommentContent.trim()
    if (!content) {
      setCommentError('Comments cannot be empty.')
      return
    }

    try {
      await dispatch(updateComment({ taskId: task.id, commentId, content })).unwrap()
      setEditingCommentId(null)
      setEditingCommentContent('')
      setCommentError('')
    } catch (error) {
      setCommentError(typeof error === 'string' ? error : 'Unable to update comment.')
    }
  }

  async function handleToggleSubtask(subtaskId) {
    try {
      await dispatch(toggleSubtask({ taskId: task.id, subtaskId })).unwrap()
      setSubtaskError('')
    } catch (error) {
      setSubtaskError(typeof error === 'string' ? error : 'Unable to update checklist item.')
    }
  }

  async function handleDeleteSubtask(subtaskId) {
    try {
      await dispatch(deleteSubtask({ taskId: task.id, subtaskId })).unwrap()
      setSubtaskError('')
    } catch (error) {
      setSubtaskError(typeof error === 'string' ? error : 'Unable to delete checklist item.')
    }
  }

  async function handleDeleteComment(commentId) {
    try {
      await dispatch(deleteComment({ taskId: task.id, commentId })).unwrap()
      setCommentError('')
    } catch (error) {
      setCommentError(typeof error === 'string' ? error : 'Unable to delete comment.')
    }
  }

  return (
    <dialog
      aria-labelledby="task-details-title"
      className="task-details-dialog"
      onCancel={handleCancel}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
      ref={dialogRef}
    >
      <div className="task-details-heading">
        <div>
          <p className="eyebrow">Task details</p>
          <h2 id="task-details-title">{task.title}</h2>
        </div>
        <button
          aria-label="Close task details"
          className="icon-button"
          onClick={onClose}
          type="button"
        >
          <X size={18} />
        </button>
      </div>

      <div className="task-details-meta">
        <span className={`status-badge status-${task.status.toLowerCase() === 'processing' ? 'processing' : task.status.toLowerCase() === 'done' ? 'done' : 'pending'}`}>
          {task.status === 'Processing' ? 'In Progress' : task.status}
        </span>
        <span className={`priority-badge priority-${task.priority.toLowerCase()}`}>
          {task.priority} priority
        </span>
      </div>

      {task.description ? (
        <RichTextContent
          className="task-details-description"
          content={task.description}
        />
      ) : (
        <p className="task-details-description">No description provided.</p>
      )}

      <div className="task-details-info-grid">
        <div className="task-detail-info">
          <span>
            <CalendarDays aria-hidden="true" size={15} />
            Due date
          </span>
          <strong>{formatDate(task.dueDate)}</strong>
        </div>
        <div className="task-detail-info">
          <span>
            <span aria-hidden="true" className="task-detail-person-icon">
              {getInitials(task.assignee?.name || 'Unassigned')}
            </span>
            Assignee
          </span>
          <strong>{task.assignee?.name || 'Unassigned'}</strong>
        </div>
        <div className="task-detail-info">
          <span>
            <Clock3 aria-hidden="true" size={15} />
            Created
          </span>
          <strong>{formatDateTime(task.createdAt)}</strong>
        </div>
        <div className="task-detail-info">
          <span>
            <Clock3 aria-hidden="true" size={15} />
            Last updated
          </span>
          <strong>{formatDateTime(task.updatedAt)}</strong>
        </div>
      </div>

      <section aria-labelledby="task-details-subtasks" className="task-details-section">
        <div className="task-details-section-heading">
          <h3 id="task-details-subtasks">
            <CheckSquare aria-hidden="true" size={15} />
            Checklist
          </h3>
          <SubtaskProgress subtasks={task.subtasks} />
        </div>
        <ul className="task-details-subtask-list">
          {task.subtasks.map((subtask) => (
            <li key={subtask.id}>
              <label
                className="task-checklist-checkbox"
                htmlFor={`checklist-${subtask.id}`}
              >
                <input
                  checked={Boolean(subtask.completed)}
                  id={`checklist-${subtask.id}`}
                  onChange={() => handleToggleSubtask(subtask.id)}
                  type="checkbox"
                />
              </label>
              {editingSubtaskId === subtask.id ? (
                <form
                  className="task-inline-edit-form"
                  onSubmit={(event) => handleUpdateSubtask(event, subtask.id)}
                >
                  <input
                    aria-label="Edit checklist item"
                    autoFocus
                    maxLength={120}
                    onChange={(event) =>
                      setEditingSubtaskTitle(event.target.value)
                    }
                    value={editingSubtaskTitle}
                  />
                  <button
                    aria-label="Save checklist item"
                    className="icon-button inline-action-save"
                    type="submit"
                  >
                    <Check aria-hidden="true" size={15} />
                  </button>
                  <button
                    aria-label="Cancel checklist item edit"
                    className="icon-button"
                    onClick={() => setEditingSubtaskId(null)}
                    type="button"
                  >
                    <X aria-hidden="true" size={15} />
                  </button>
                </form>
              ) : (
                <span className={subtask.completed ? 'subtask-done' : ''}>
                  {subtask.title}
                </span>
              )}
              {editingSubtaskId !== subtask.id && (
                <div className="task-item-actions">
                  <button
                    aria-label={`Edit ${subtask.title}`}
                    className="icon-button"
                    onClick={() => {
                      setEditingSubtaskId(subtask.id)
                      setEditingSubtaskTitle(subtask.title)
                      setSubtaskError('')
                    }}
                    type="button"
                  >
                    <Pencil aria-hidden="true" size={14} />
                  </button>
                  <button
                    aria-label={`Delete ${subtask.title}`}
                    className="icon-button task-item-delete"
                    onClick={() => handleDeleteSubtask(subtask.id)}
                    type="button"
                  >
                    <Trash2 aria-hidden="true" size={14} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <form className="task-inline-form" onSubmit={handleAddSubtask}>
          <input
            aria-label="New checklist item"
            maxLength={120}
            onChange={(event) => setNewSubtaskTitle(event.target.value)}
            placeholder="Add a checklist item..."
            value={newSubtaskTitle}
          />
          <button className="secondary-button" type="submit">
            <Plus aria-hidden="true" size={14} />
            Add
          </button>
        </form>
        {subtaskError && (
          <p className="field-error" role="alert">
            {subtaskError}
          </p>
        )}
      </section>

      <section aria-labelledby="task-details-comments" className="task-details-section">
        <div className="task-details-section-heading">
          <h3 id="task-details-comments">
            <MessageCircle aria-hidden="true" size={15} />
            Comments
          </h3>
          <span>{task.comments.length}</span>
        </div>
        {task.comments.length === 0 && (
          <p className="task-details-empty">No comments yet.</p>
        )}
        <ul className="task-comments-list">
          {task.comments.map((comment) => (
            <li key={comment.id}>
              <div className="task-comment-heading">
                <strong>
                  {comment.author?.name || comment.user?.name || 'Unknown author'}
                </strong>
                <time dateTime={comment.createdAt}>
                  {formatDateTime(comment.createdAt)}
                </time>
              </div>
              {editingCommentId === comment.id ? (
                <form
                  className="task-comment-edit-form"
                  onSubmit={(event) => handleUpdateComment(event, comment.id)}
                >
                  <textarea
                    aria-label="Edit comment"
                    autoFocus
                    maxLength={2000}
                    onChange={(event) =>
                      setEditingCommentContent(event.target.value)
                    }
                    rows={3}
                    value={editingCommentContent}
                  />
                  <div className="task-item-actions">
                    <button className="secondary-button" type="submit">
                      Save
                    </button>
                    <button
                      aria-label="Cancel comment edit"
                      className="icon-button"
                      onClick={() => setEditingCommentId(null)}
                      type="button"
                    >
                      <X aria-hidden="true" size={15} />
                    </button>
                  </div>
                </form>
              ) : (
                <p>{comment.content ?? comment.text ?? ''}</p>
              )}
              {comment.author?.id === currentUser.id &&
                editingCommentId !== comment.id && (
                  <div className="task-comment-actions">
                    <button
                      className="task-comment-action"
                      onClick={() => {
                        setEditingCommentId(comment.id)
                        setEditingCommentContent(
                          comment.content ?? comment.text ?? '',
                        )
                        setCommentError('')
                      }}
                      type="button"
                    >
                      <Pencil aria-hidden="true" size={12} />
                      Edit
                    </button>
                    <button
                      className="task-comment-action task-comment-delete"
                      onClick={() => handleDeleteComment(comment.id)}
                      type="button"
                    >
                      <Trash2 aria-hidden="true" size={12} />
                      Delete
                    </button>
                  </div>
                )}
            </li>
          ))}
        </ul>
        <form className="task-comment-form" onSubmit={handleAddComment}>
          <textarea
            aria-label="Write a comment"
            maxLength={2000}
            onChange={(event) => setNewComment(event.target.value)}
            placeholder="Write a comment..."
            rows={3}
            value={newComment}
          />
          <button className="primary-button" type="submit">
            <Send aria-hidden="true" size={14} />
            Post comment
          </button>
        </form>
        {commentError && (
          <p className="field-error" role="alert">
            {commentError}
          </p>
        )}
      </section>

      <footer className="task-details-actions">
        {canDeleteTasks && (
          <button
            className="danger-outline-button"
            onClick={onDelete}
            type="button"
          >
            <Trash2 aria-hidden="true" size={15} />
            Delete
          </button>
        )}
        <button className="primary-button" onClick={onEdit} type="button">
          <Pencil aria-hidden="true" size={15} />
          Edit task
        </button>
      </footer>
    </dialog>
  )
}
