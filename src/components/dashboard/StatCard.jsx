export default function StatCard({
  title,
  value,
  detail,
  icon: Icon,
  tone = 'indigo',
}) {
  return (
    <article className="dashboard-stat-card">
      <div className="stat-card-topline">
        <span className="stat-card-title">{title}</span>
        <span className={`stat-card-icon stat-card-icon-${tone}`}>
          <Icon aria-hidden="true" size={18} strokeWidth={1.9} />
        </span>
      </div>
      <strong className="stat-card-value">{value}</strong>
      <span className="stat-card-detail">{detail}</span>
    </article>
  )
}
