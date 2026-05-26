// Format ageMinutes into a human-readable string e.g. "3h 12m" or "45m"
function formatAge(minutes) {
  if (minutes < 1) return '< 1m';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const STATUS_LABELS = {
  open:        'Open',
  in_progress: 'In Progress',
  resolved:    'Resolved',
  closed:      'Closed',
};

const FORWARD_LABEL = {
  open:        '→ In Progress',
  in_progress: '→ Resolved',
  resolved:    '→ Closed',
};
const BACK_LABEL = {
  in_progress: '← Open',
  resolved:    '← In Progress',
  closed:      '← Resolved',
};

// Determine which direction each transition is (for styling)
const STATUS_ORDER = ['open', 'in_progress', 'resolved', 'closed'];

export default function TicketCard({ ticket, onMove, onDelete, onDragStart, snapBack }) {
  const {
    _id, subject, customerEmail, priority,
    status, ageMinutes, slaBreached, validTransitions = [],
  } = ticket;

  const currentIdx = STATUS_ORDER.indexOf(status);

  // Separate valid transitions into forward and backward
  const forwardMoves = validTransitions.filter(s => STATUS_ORDER.indexOf(s) > currentIdx);
  const backMoves    = validTransitions.filter(s => STATUS_ORDER.indexOf(s) < currentIdx);

  return (
    <article
      id={`ticket-${_id}`}
      className={`ticket-card priority-${priority} ${snapBack ? 'snap-back' : ''}`}
      draggable
      onDragStart={() => onDragStart(_id, status)}
      aria-label={`Ticket: ${subject}`}
    >
      <div className="card-top">
        <span className="card-subject">{subject}</span>
        <button
          className="card-delete-btn"
          onClick={() => {
            if (window.confirm('Delete this ticket?')) onDelete(_id);
          }}
          title="Delete ticket"
          aria-label="Delete ticket"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
        </button>
      </div>

      <div className="card-email" title={customerEmail}>{customerEmail}</div>

      <div className="card-meta">
        <span className={`priority-badge ${priority}`}>{priority}</span>

        <span className="age-chip">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <circle cx="5" cy="5" r="4" stroke="#8b90b8" strokeWidth="1.2"/>
            <path d="M5 2.5V5l1.5 1.5" stroke="#8b90b8" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
          {formatAge(ageMinutes)}
        </span>

        {slaBreached && (
          <span className="breach-indicator">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M5 1L9 9H1L5 1Z" stroke="#ef4444" strokeWidth="1.2" strokeLinejoin="round"/>
              <path d="M5 4.5v2M5 8h.01" stroke="#ef4444" strokeWidth="1.2" strokeLinecap="round"/>
            </svg>
            SLA Breached
          </span>
        )}
      </div>

      {/* Move buttons — only show valid adjacent transitions */}
      {(forwardMoves.length > 0 || backMoves.length > 0) && (
        <div className="card-actions">
          {backMoves.map(s => (
            <button
              key={s}
              id={`move-${_id}-${s}`}
              className="move-btn back"
              onClick={() => onMove(_id, s)}
              title={`Move to ${STATUS_LABELS[s]}`}
            >
              {BACK_LABEL[status]}
            </button>
          ))}
          {forwardMoves.map(s => (
            <button
              key={s}
              id={`move-${_id}-${s}`}
              className="move-btn forward"
              onClick={() => onMove(_id, s)}
              title={`Move to ${STATUS_LABELS[s]}`}
            >
              {FORWARD_LABEL[status]}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
