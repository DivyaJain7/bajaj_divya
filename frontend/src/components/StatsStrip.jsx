export default function StatsStrip({ stats }) {
  if (!stats) return null;
  const { byStatus, byPriority, slaBreachedCount, total } = stats;

  const statusItems = [
    { key: 'open',        label: 'Open',        color: '#3b82f6' },
    { key: 'in_progress', label: 'In Progress',  color: '#f59e0b' },
    { key: 'resolved',    label: 'Resolved',     color: '#10b981' },
    { key: 'closed',      label: 'Closed',       color: '#6b7280' },
  ];

  return (
    <div className="stats-strip" role="region" aria-label="Ticket statistics">
      {statusItems.map(({ key, label, color }) => (
        <div key={key} className="stat-pill">
          <span className="stat-dot" style={{ background: color }} />
          <span className="stat-count">{byStatus[key] ?? 0}</span>
          <span className="stat-label">{label}</span>
        </div>
      ))}

      <div className="stat-pill" style={{ marginLeft: 'auto' }}>
        <span className="stat-count" style={{ color: '#a78bfa' }}>{total}</span>
        <span className="stat-label">Total</span>
      </div>

      <div className={`stat-pill ${slaBreachedCount > 0 ? 'breach' : ''}`}>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <circle cx="5" cy="5" r="4" stroke={slaBreachedCount > 0 ? '#ef4444' : '#555875'} strokeWidth="1.5"/>
          <path d="M5 3v2.5L6.5 7" stroke={slaBreachedCount > 0 ? '#ef4444' : '#555875'} strokeWidth="1.2" strokeLinecap="round"/>
        </svg>
        <span className="stat-count">{slaBreachedCount}</span>
        <span className="stat-label">SLA Breached</span>
      </div>
    </div>
  );
}
