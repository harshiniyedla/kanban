import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock3,
  ListTodo,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import AssigneeDistributionChart from '../components/AssigneeDistributionChart.jsx'
import StatCard from '../components/dashboard/StatCard.jsx'
import TaskCompletionChart from '../components/TaskCompletionChart.jsx'
import PriorityDistributionChart from '../components/PriorityDistributionChart.jsx'
import { taskApi } from '../services/api.js'
import { getApiErrorMessage } from '../services/apiClient.js'
import { selectSelectedWorkspaceId } from '../features/workspaces/workspaceSlice.js'
import { useSelector } from 'react-redux'

const dateRanges = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
]

const emptyAnalytics = {
  totalTasks: 0,
  completedTasks: 0,
  pendingTasks: 0,
  inProgressTasks: 0,
  overdueTasks: 0,
  completionPercentage: 0,
  completionSeries: [],
  assigneeDistribution: [],
  priorityDistribution: [],
}

export default function Analytics() {
  const workspaceId = useSelector(selectSelectedWorkspaceId)
  const [selectedRange, setSelectedRange] = useState('30')
  const [request, setRequest] = useState({
    key: '',
    status: 'idle',
    data: emptyAnalytics,
    error: '',
  })
  const requestKey = workspaceId ? `${workspaceId}:${selectedRange}` : ''

  useEffect(() => {
    if (!workspaceId) return undefined

    let active = true
    taskApi.analytics(workspaceId, selectedRange)
      .then((result) => {
        if (active) {
          setRequest({ key: requestKey, status: 'idle', data: result, error: '' })
        }
      })
      .catch((requestError) => {
        if (active) {
          setRequest({
            key: requestKey,
            status: 'idle',
            data: emptyAnalytics,
            error: getApiErrorMessage(requestError, 'Unable to load analytics.'),
          })
        }
      })
    return () => { active = false }
  }, [requestKey, selectedRange, workspaceId])

  const analytics = request.key === requestKey ? request.data : emptyAnalytics
  const error = request.key === requestKey ? request.error : ''
  const isLoading = Boolean(workspaceId && request.key !== requestKey)

  const selectedRangeLabel =
    dateRanges.find((range) => range.value === selectedRange)?.label ?? 'All time'
  const statCards = [
    { title: 'Total tasks', value: analytics.totalTasks, detail: 'Across all statuses', icon: ListTodo, tone: 'indigo' },
    { title: 'Completed', value: analytics.completedTasks, detail: 'Marked as done', icon: CheckCircle2, tone: 'green' },
    { title: 'Pending', value: analytics.pendingTasks, detail: 'Waiting to start', icon: CircleDashed, tone: 'amber' },
    { title: 'In progress', value: analytics.inProgressTasks, detail: 'Currently processing', icon: Clock3, tone: 'violet' },
    { title: 'Overdue', value: analytics.overdueTasks, detail: 'Past due and not done', icon: AlertTriangle, tone: 'red' },
    { title: 'Completion rate', value: `${analytics.completionPercentage.toFixed(1)}%`, detail: 'Completed / total tasks', icon: TrendingUp, tone: 'green' },
  ]

  return (
    <section className="page-section analytics-page">
      <div className="page-heading analytics-heading">
        <div>
          <p className="eyebrow">Insights</p>
          <h2>Analytics</h2>
          <p className="page-description">Workspace reports are calculated from persisted task data.</p>
        </div>
      </div>

      {error && <p className="form-submit-error" role="alert">{error}</p>}
      {isLoading && <p className="py-2 text-sm text-slate-500" role="status">Loading workspace analytics…</p>}
      <section aria-label="Task statistics" className="analytics-stat-grid">
        {statCards.map((stat) => <StatCard key={stat.title} {...stat} />)}
      </section>

      <section aria-label="Completion date range" className="analytics-date-filter">
        <div>
          <h3>Completion trend</h3>
          <p>Daily completions are grouped by their stored completedAt date.</p>
        </div>
        <div aria-label="Date range" className="analytics-date-filters" role="group">
          {dateRanges.map((range) => (
            <button
              aria-pressed={selectedRange === range.value}
              className={selectedRange === range.value ? 'analytics-date-filter-button is-selected' : 'analytics-date-filter-button'}
              key={range.value}
              onClick={() => setSelectedRange(range.value)}
              type="button"
            >
              {range.label}
            </button>
          ))}
        </div>
      </section>

      <div className="analytics-chart-grid">
        <TaskCompletionChart data={analytics.completionSeries} rangeLabel={selectedRangeLabel} />
        <AssigneeDistributionChart data={analytics.assigneeDistribution} />
        <PriorityDistributionChart data={analytics.priorityDistribution} />
      </div>
    </section>
  )
}
