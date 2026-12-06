import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'

const chartColors = [
  '#5a50d5',
  '#3b82a0',
  '#e5a545',
  '#7b62be',
  '#39a675',
  '#d66775',
  '#8a94a6',
]

export default function AssigneeDistributionChart({ data }) {
  return (
    <section
      aria-labelledby="assignee-distribution-chart-title"
      className="dashboard-panel analytics-chart-panel"
    >
      <div className="analytics-chart-heading">
        <div>
          <h3 id="assignee-distribution-chart-title">Tasks by assignee</h3>
          <p>Current task assignments</p>
        </div>
      </div>
      {data.length ? (
        <div className="analytics-chart-area analytics-pie-chart-area">
          <ResponsiveContainer height="100%" width="100%">
            <PieChart>
              <Pie
                cx="50%"
                cy="44%"
                data={data}
                dataKey="value"
                label={({ value }) => value}
                labelLine={false}
                nameKey="name"
                outerRadius="68%"
                paddingAngle={2}
              >
                {data.map((entry, index) => (
                  <Cell
                    fill={
                      entry.name === 'Unassigned'
                        ? '#a5adba'
                        : chartColors[index % chartColors.length]
                    }
                    key={entry.name}
                    stroke="#fff"
                    strokeWidth={2}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  border: '1px solid #e8eaf1',
                  borderRadius: 9,
                  boxShadow: '0 8px 24px rgb(30 39 61 / 10%)',
                  fontSize: 11,
                }}
                formatter={(value, name) => [
                  `${value} ${value === 1 ? 'task' : 'tasks'}`,
                  name,
                ]}
              />
              <Legend
                align="center"
                iconType="circle"
                layout="horizontal"
                verticalAlign="bottom"
                wrapperStyle={{ fontSize: 10, paddingTop: 4 }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="analytics-empty-state" role="status">
          <span className="analytics-empty-icon">—</span>
          <strong>No tasks to distribute</strong>
          <p>Tasks will be grouped here as they are added to the workspace.</p>
        </div>
      )}
    </section>
  )
}
