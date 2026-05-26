const PRIORITIES = ['urgent', 'high', 'medium', 'low'];

export default function Filters({ filters, onChange }) {
  const setPriority = (p) =>
    onChange(f => ({ ...f, priority: f.priority === p ? '' : p }));

  const toggleBreach = () =>
    onChange(f => ({ ...f, breached: !f.breached }));

  return (
    <div className="filters-bar" role="toolbar" aria-label="Ticket filters">
      <span className="filters-label">Filter:</span>

      <button
        id="filter-all-btn"
        className={`filter-btn ${!filters.priority ? 'active' : ''}`}
        onClick={() => onChange(f => ({ ...f, priority: '' }))}
      >
        All
      </button>

      {PRIORITIES.map(p => (
        <button
          key={p}
          id={`filter-${p}-btn`}
          className={`filter-btn ${filters.priority === p ? `active ${p}` : ''}`}
          onClick={() => setPriority(p)}
        >
          {p.charAt(0).toUpperCase() + p.slice(1)}
        </button>
      ))}

      <button
        id="filter-breach-toggle"
        className={`filter-breach-toggle ${filters.breached ? 'active' : ''}`}
        onClick={toggleBreach}
        title="Show only SLA-breached tickets"
      >
        {filters.breached && <span className="breach-dot" />}
        SLA Breached Only
      </button>
    </div>
  );
}
