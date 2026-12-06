import { Draggable, Droppable } from '@hello-pangea/dnd'
import { Plus } from 'lucide-react'
import TaskCard from './TaskCard'

export default function KanbanColumn({
  column,
  tasks,
  emptyMessage,
  isDragDisabled,
  onCreateTask,
  onTaskClick,
}) {
  return (
    <section aria-labelledby={`column-${column.status}`} className={`kanban-column kanban-column-${column.status.toLowerCase()}`}>
      <header className="kanban-column-header">
        <div className="kanban-column-heading">
          <span aria-hidden="true" className={`kanban-column-dot kanban-column-dot-${column.status.toLowerCase()}`} />
          <h2 id={`column-${column.status}`}>{column.title}</h2>
          <span aria-label={`${tasks.length} tasks`} className="kanban-column-count">
            {tasks.length}
          </span>
        </div>
        <button
          aria-label={`Create task in ${column.title}`}
          className="kanban-add-task-button"
          onClick={() => onCreateTask(column.status)}
          type="button"
        >
          <Plus aria-hidden="true" size={17} />
        </button>
      </header>

      <Droppable droppableId={column.status} type="TASK">
        {(dropProvided, snapshot) => (
          <div
            className={`kanban-column-dropzone${snapshot.isDraggingOver ? ' kanban-column-dropzone-active' : ''}`}
            ref={dropProvided.innerRef}
            {...dropProvided.droppableProps}
          >
            {tasks.map((task, index) => (
              <Draggable
                draggableId={task.id}
                index={index}
                isDragDisabled={isDragDisabled}
                key={task.id}
              >
                {(dragProvided, dragSnapshot) => (
                  <TaskCard
                    isDragging={dragSnapshot.isDragging}
                    onClick={() => onTaskClick(task.id)}
                    provided={dragProvided}
                    task={task}
                  />
                )}
              </Draggable>
            ))}
            {dropProvided.placeholder}
            {tasks.length === 0 && (
              <div className="kanban-empty-state">
                <span className="kanban-empty-icon">
                  <Plus aria-hidden="true" size={17} />
                </span>
                <p>{emptyMessage}</p>
                <span>Drop a task here or add a new one.</span>
              </div>
            )}
          </div>
        )}
      </Droppable>
    </section>
  )
}
