import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function parseDate(value) {
  return new Date(`${value}T00:00:00`)
}

function formatDate(value, options = { month: 'short', day: 'numeric' }) {
  const date = parseDate(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, options).format(date)
}

export default function TaskCompletionChart({ data, rangeLabel }) {
  const hasCompletions = data.some((point) => point.count > 0)

  return (
    <section
      aria-labelledby="task-completion-chart-title"
      className="dashboard-panel analytics-chart-panel"
    >
      <div className="analytics-chart-heading">
        <div>
          <h3 id="task-completion-chart-title">Tasks completed over time</h3>
          <p>Daily completions · {rangeLabel}</p>
        </div>
      </div>
      {hasCompletions ? (
        <div className="analytics-chart-area">
          <ResponsiveContainer height="100%" width="100%">
            <LineChart
              accessibilityLayer
              data={data}
              margin={{ top: 14, right: 12, bottom: 4, left: -12 }}
            >
              <CartesianGrid
                stroke="#edf0f5"
                strokeDasharray="3 4"
                vertical={false}
              />
              <XAxis
                axisLine={false}
                dataKey="date"
                minTickGap={24}
                tick={{ fill: '#8b93a2', fontSize: 10 }}
                tickFormatter={(value) => formatDate(value)}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                domain={[0, 'auto']}
                tick={{ fill: '#8b93a2', fontSize: 10 }}
                tickLine={false}
                width={34}
              />
              <Tooltip
                contentStyle={{
                  border: '1px solid #e8eaf1',
                  borderRadius: 9,
                  boxShadow: '0 8px 24px rgb(30 39 61 / 10%)',
                  fontSize: 11,
                }}
                formatter={(value) => [
                  `${value} ${value === 1 ? 'task' : 'tasks'}`,
                  'Completed',
                ]}
                labelFormatter={(value) =>
                  formatDate(value, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                }
              />
              <Line
                activeDot={{ r: 5, strokeWidth: 0 }}
                dataKey="count"
                dot={{ r: 2.5, strokeWidth: 0 }}
                name="Completed"
                stroke="#5a50d5"
                strokeWidth={2.5}
                type="monotone"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="analytics-empty-state" role="status">
          <span className="analytics-empty-icon">—</span>
          <strong>No recorded completions in this period</strong>
          <p>
            This chart uses only actual completion dates. Moving a task to Done
            records its completion date; task creation dates are never used.
          </p>
        </div>
      )}
    </section>
  )
}
