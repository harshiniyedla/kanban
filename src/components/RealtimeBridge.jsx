import { useEffect } from 'react'
import { io } from 'socket.io-client'
import { useDispatch, useSelector } from 'react-redux'
import { API_BASE_URL, getAccessToken } from '../services/apiClient.js'
import { selectIsAuthenticated } from '../features/auth/authSlice.js'
import { taskEventReceived } from '../features/tasks/taskEvents.js'
import { notificationReceived } from '../features/notifications/notificationSlice.js'
import {
  removeTaskFromServer,
  upsertTaskFromServer,
} from '../features/tasks/taskSlice.js'
import { selectSelectedWorkspaceId } from '../features/workspaces/workspaceSlice.js'

export default function RealtimeBridge() {
  const dispatch = useDispatch()
  const authenticated = useSelector(selectIsAuthenticated)
  const workspaceId = useSelector(selectSelectedWorkspaceId)

  useEffect(() => {
    const token = getAccessToken()
    if (!authenticated || !token || !workspaceId) return undefined

    const socketUrl = new URL(API_BASE_URL, window.location.origin).origin
    const socket = io(socketUrl, {
      auth: { token },
      autoConnect: false,
      transports: ['websocket', 'polling'],
    })

    const handleTaskEvent = (event) => {
      if (event.workspaceId !== workspaceId || !event.id) return
      dispatch(taskEventReceived(event))
      dispatch(notificationReceived({
        id: `live-${event.id}`,
        type: event.type,
        message: `${event.taskTitle} was ${event.type === 'task_created' ? 'created' : event.type === 'task_deleted' ? 'deleted' : 'updated'}.`,
        taskTitle: event.taskTitle,
        taskId: event.taskId,
        workspaceId: event.workspaceId,
        createdAt: event.occurredAt,
      }))
      if (event.type === 'task_deleted') {
        dispatch(removeTaskFromServer(event.taskId))
      } else if (event.task) {
        dispatch(upsertTaskFromServer(event.task))
      }
    }

    socket.on('connect', () => {
      socket.emit('workspace:join', workspaceId, (result) => {
        if (result?.error) console.error('Realtime workspace subscription failed:', result.error)
      })
    })
    socket.on('connect_error', (error) => {
      console.error('Realtime connection failed:', error.message)
    })
    socket.on('task_created', handleTaskEvent)
    socket.on('task_updated', handleTaskEvent)
    socket.on('task_deleted', handleTaskEvent)
    socket.connect()

    return () => {
      socket.emit('workspace:leave', workspaceId)
      socket.off('task_created', handleTaskEvent)
      socket.off('task_updated', handleTaskEvent)
      socket.off('task_deleted', handleTaskEvent)
      socket.disconnect()
    }
  }, [authenticated, dispatch, workspaceId])

  return null
}
