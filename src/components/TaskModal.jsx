import { Plus, Trash2, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  addSubtask,
  addTask,
  deleteSubtask,
  updateSubtask,
  updateTask,
} from '../features/tasks/taskSlice'
import {
  selectSelectedWorkspace,
  selectSelectedWorkspaceId,
} from '../features/workspaces/workspaceSlice.js'

const RichTextEditor = lazy(() => import('./RichTextEditor.jsx'))

function isValidDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(0)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCFullYear(year, month - 1, day)
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function assigneeValue(assignee) {
  return assignee?.id || (assignee?.name ? `name:${assignee.name}` : '')
}

export default function TaskModal({
  task,
  initialStatus = 'Pending',
  onClose,
}) {
  const dispatch = useDispatch()
  const workspace = useSelector(selectSelectedWorkspace)
  const workspaceId = useSelector(selectSelectedWorkspaceId)
  const dialogRef = useRef(null)
  const submitGuard = useRef(false)
  const draftCounter = useRef(0)

  const [title, setTitle] = useState(() => task?.title ?? '')
  const [description, setDescription] = useState(() => task?.description ?? '')
  const [priority, setPriority] = useState(() => task?.priority ?? '')
  const [status, setStatus] = useState(() => task?.status ?? initialStatus)
  const [dueDate, setDueDate] = useState(() => task?.dueDate ?? '')
  const [assigneeId, setAssigneeId] = useState(() =>
    assigneeValue(task?.assignee),
  )
  const [subtasks, setSubtasks] = useState(() =>
    (task?.subtasks ?? []).map((subtask, index) => ({
      ...subtask,
      draftKey: subtask.id ?? `existing-${index}`,
    })),
  )
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const assignees = useMemo(() => {
    const options = new Map()
    workspace?.members.forEach((member) => {
      options.set(member.id, {
        id: member.id,
        name: member.name,
        avatar: member.avatar,
      })
    })
    if (task?.assignee?.name) {
      options.set(assigneeValue(task.assignee), task.assignee)
    }

    return [...options.entries()].sort((left, right) =>
      left[1].name.localeCompare(right[1].name),
    )
  }, [task, workspace])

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
    if (!submitGuard.current) {
      onClose()
    }
  }

  function handleCancel(event) {
    event.preventDefault()
    closeIfAllowed()
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget) {
      closeIfAllowed()
    }
  }

  function updateSubtaskField(draftKey, field, value) {
    setSubtasks((current) =>
      current.map((subtask) =>
        subtask.draftKey === draftKey
          ? { ...subtask, [field]: value }
          : subtask,
      ),
    )
  }

  function addSubtaskRow() {
    draftCounter.current += 1
    setSubtasks((current) => [
      ...current,
      {
        draftKey: `draft-${draftCounter.current}`,
        title: '',
        completed: false,
      },
    ])
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitGuard.current) return

    const validationErrors = {}
    if (!title.trim()) {
      validationErrors.title = 'Enter a task title.'
    }
    if (!priority) {
      validationErrors.priority = 'Select a priority.'
    }
    if (dueDate && !isValidDate(dueDate)) {
      validationErrors.dueDate = 'Enter a valid due date.'
    }
    if (subtasks.some((subtask) => !subtask.title.trim())) {
      validationErrors.subtasks = 'Remove empty subtasks or enter a title.'
    }

    setErrors(validationErrors)
    setSubmitError('')
    if (Object.keys(validationErrors).length > 0) return

    submitGuard.current = true
    setIsSubmitting(true)
    const taskFields = {
      title: title.trim(),
      description: description.trim(),
      workspaceId,
      priority,
      status,
      dueDate,
      assignee: assignees.find(([id]) => id === assigneeId)?.[1] ?? {
        id: '',
        name: 'Unassigned',
        avatar: '',
      },
      subtasks: subtasks.map(({ title, completed }) => ({
        title: title.trim(),
        completed: Boolean(completed),
      })),
    }

    try {
      let taskId = task?.id

      if (task) {
        await dispatch(updateTask({ id: task.id, updates: taskFields })).unwrap()
      } else {
        const created = await dispatch(addTask(taskFields)).unwrap()
        taskId = created.id
      }

      if (task) {
        const savedSubtaskIds = new Set(
          subtasks.filter((subtask) => subtask.id).map((subtask) => subtask.id),
        )
        for (const subtask of task.subtasks ?? []) {
          if (!savedSubtaskIds.has(subtask.id)) {
            await dispatch(deleteSubtask({ taskId, subtaskId: subtask.id })).unwrap()
          }
        }

        for (const subtask of subtasks) {
          const subtaskFields = {
            title: subtask.title.trim(),
            completed: Boolean(subtask.completed),
          }

          if (subtask.id) {
            const previousSubtask = task.subtasks.find(
              (item) => item.id === subtask.id,
            )
            if (
              previousSubtask &&
              (previousSubtask.title !== subtaskFields.title ||
                Boolean(previousSubtask.completed) !== Boolean(subtaskFields.completed))
            ) {
              await dispatch(updateSubtask({
                taskId,
                subtaskId: subtask.id,
                updates: subtaskFields,
              })).unwrap()
            }
          } else {
            await dispatch(addSubtask({ taskId, ...subtaskFields })).unwrap()
          }
        }
      }

      onClose()
    } catch (error) {
      submitGuard.current = false
      setIsSubmitting(false)
      setSubmitError(
        typeof error === 'string'
          ? error
          : error instanceof Error
            ? error.message
            : 'Unable to save this task.',
      )
    }
  }

  return (
    <dialog
      aria-labelledby="task-modal-title"
      className="task-dialog"
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      ref={dialogRef}
    >
      <div className="task-dialog-heading">
        <div>
          <p className="eyebrow">{task ? 'Task details' : 'New item'}</p>
          <h2 id="task-modal-title">{task ? 'Edit task' : 'Create a task'}</h2>
        </div>
        <button
          aria-label="Close task dialog"
          className="icon-button"
          disabled={isSubmitting}
          onClick={closeIfAllowed}
          type="button"
        >
          <X size={18} />
        </button>
      </div>

      <form className="task-form" noValidate onSubmit={handleSubmit}>
        <label>
          Task title <span className="required-mark">*</span>
          <input
            aria-describedby={errors.title ? 'task-title-error' : undefined}
            aria-invalid={Boolean(errors.title)}
            autoFocus
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="What needs to be done?"
            value={title}
          />
          {errors.title && (
            <span className="field-error" id="task-title-error">
              {errors.title}
            </span>
          )}
        </label>

        <div className="task-form-field">
          <span className="task-form-field-label">Description</span>
          <Suspense
            fallback={
              <div className="rich-text-loading" role="status">
                Loading description editor...
              </div>
            }
          >
            <RichTextEditor onChange={setDescription} value={description} />
          </Suspense>
        </div>

        <div className="task-form-row">
          <label>
            Priority <span className="required-mark">*</span>
            <select
              aria-describedby={errors.priority ? 'task-priority-error' : undefined}
              aria-invalid={Boolean(errors.priority)}
              onChange={(event) => setPriority(event.target.value)}
              value={priority}
            >
              <option value="">Select priority</option>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
              <option>Urgent</option>
            </select>
            {errors.priority && (
              <span className="field-error" id="task-priority-error">
                {errors.priority}
              </span>
            )}
          </label>
          <label>
            Status
            <select
              onChange={(event) => setStatus(event.target.value)}
              value={status}
            >
              <option>Pending</option>
              <option>Processing</option>
              <option>Done</option>
            </select>
          </label>
        </div>

        <div className="task-form-row">
          <label>
            Due date
            <input
              aria-describedby={errors.dueDate ? 'task-due-date-error' : undefined}
              aria-invalid={Boolean(errors.dueDate)}
              onChange={(event) => setDueDate(event.target.value)}
              type="date"
              value={dueDate}
            />
            {errors.dueDate && (
              <span className="field-error" id="task-due-date-error">
                {errors.dueDate}
              </span>
            )}
          </label>
          <label>
            Assignee
            <select
              onChange={(event) => setAssigneeId(event.target.value)}
              value={assigneeId}
            >
              <option value="">Unassigned</option>
              {assignees.map(([id, assignee]) => (
                <option key={id} value={id}>
                  {assignee.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="task-subtask-editor">
          <div className="task-subtask-heading">
            <span>Subtasks</span>
            <button
              className="subtask-add-button"
              onClick={addSubtaskRow}
              type="button"
            >
              <Plus aria-hidden="true" size={14} />
              Add subtask
            </button>
          </div>
          {subtasks.map((subtask) => (
            <div className="task-subtask-row" key={subtask.draftKey}>
              <input
                aria-label="Subtask title"
                maxLength={120}
                onChange={(event) =>
                  updateSubtaskField(
                    subtask.draftKey,
                    'title',
                    event.target.value,
                  )
                }
                placeholder="Subtask title"
                value={subtask.title}
              />
              {subtask.id && (
                <label className="subtask-completed-toggle">
                  <input
                    checked={Boolean(subtask.completed)}
                    onChange={(event) =>
                      updateSubtaskField(
                        subtask.draftKey,
                        'completed',
                        event.target.checked,
                      )
                    }
                    type="checkbox"
                  />
                  Done
                </label>
              )}
              <button
                aria-label="Remove subtask"
                className="icon-button subtask-remove-button"
                onClick={() =>
                  setSubtasks((current) =>
                    current.filter(
                      (item) => item.draftKey !== subtask.draftKey,
                    ),
                  )
                }
                type="button"
              >
                <Trash2 aria-hidden="true" size={15} />
              </button>
            </div>
          ))}
          {errors.subtasks && (
            <span className="field-error">{errors.subtasks}</span>
          )}
        </div>

        {submitError && (
          <p className="form-submit-error" role="alert">
            {submitError}
          </p>
        )}

        <div className="task-form-actions">
          <button
            className="secondary-button"
            disabled={isSubmitting}
            onClick={closeIfAllowed}
            type="button"
          >
            Cancel
          </button>
          <button
            className="primary-button"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Saving...' : task ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
