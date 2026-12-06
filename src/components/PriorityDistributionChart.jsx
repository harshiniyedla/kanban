import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

const colors = {
  Urgent: '#d94b62',
  High: '#e58a48',
  Medium: '#5a50d5',
  Low: '#3b82a0',
}

export default function PriorityDistributionChart({ data }) {
  return (
    <section aria-labelledby="priority-distribution-title" className="dashboard-panel analytics-chart-panel">
      <div className="analytics-chart-heading">
        <div><h3 id="priority-distribution-title">Tasks by priority</h3><p>Current priority distribution</p></div>
      </div>
      {data.length ? (
        <div className="analytics-chart-area analytics-pie-chart-area">
          <ResponsiveContainer height="100%" width="100%">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="48%" outerRadius="68%" paddingAngle={2}>
                {data.map((entry) => <Cell fill={colors[entry.name] ?? '#9aa3b2'} key={entry.name} stroke="#fff" strokeWidth={2} />)}
              </Pie>
              <Tooltip formatter={(value, name) => [`${value} ${value === 1 ? 'task' : 'tasks'}`, name]} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="analytics-empty-state" role="status">
          <span className="analytics-empty-icon">—</span>
          <strong>No priority data yet</strong>
          <p>Priority distribution will appear after tasks are added.</p>
        </div>
      )}
    </section>
  )
}
