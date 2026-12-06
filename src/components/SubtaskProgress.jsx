export default function SubtaskProgress({ subtasks = [] }) {
  const total = subtasks.length
  const completed = subtasks.filter((subtask) => subtask.completed).length
  const percentage = total ? Math.round((completed / total) * 100) : 0

  return (
    <div className="subtask-progress">
      <div
        aria-label={`${completed} of ${total} checklist items complete`}
        aria-valuemax={Math.max(total, 1)}
        aria-valuemin={0}
        aria-valuenow={completed}
        className="subtask-progress-track"
        role="progressbar"
      >
        <span
          className="subtask-progress-fill"
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="subtask-progress-count">
        {completed}/{total}
      </span>
    </div>
  )
}
