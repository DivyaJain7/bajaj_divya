import { useState, useRef } from 'react';
import TicketCard from './TicketCard';

const COLUMNS = [
  { key: 'open',        label: 'Open',        color: '#3b82f6' },
  { key: 'in_progress', label: 'In Progress',  color: '#f59e0b' },
  { key: 'resolved',    label: 'Resolved',     color: '#10b981' },
  { key: 'closed',      label: 'Closed',       color: '#6b7280' },
];

export default function Board({ grouped, onMove, onDragMove, onDelete }) {
  const [dragOver, setDragOver]   = useState(null); // column key being dragged over
  const [snapBack, setSnapBack]   = useState(null); // ticket id that snapped back
  const dragTicketRef             = useRef(null);   // { id, fromStatus }

  // ── Drag handlers ──
  const handleDragStart = (ticketId, fromStatus) => {
    dragTicketRef.current = { id: ticketId, fromStatus };
  };

  const handleDragOver = (e, colKey) => {
    e.preventDefault();
    setDragOver(colKey);
  };

  const handleDragLeave = () => setDragOver(null);

  const handleDrop = async (e, colKey) => {
    e.preventDefault();
    setDragOver(null);
    const drag = dragTicketRef.current;
    if (!drag || drag.fromStatus === colKey) return;

    const success = await onDragMove(drag.id, colKey);
    if (!success) {
      // Snap-back animation for invalid drop
      setSnapBack(drag.id);
      setTimeout(() => setSnapBack(null), 450);
    }
    dragTicketRef.current = null;
  };

  return (
    <main className="board-container" role="main" aria-label="Ticket board">
      {COLUMNS.map(col => {
        const tickets = grouped[col.key] || [];
        return (
          <div
            key={col.key}
            id={`column-${col.key}`}
            className={`column ${dragOver === col.key ? 'drag-over' : ''}`}
            onDragOver={e => handleDragOver(e, col.key)}
            onDragLeave={handleDragLeave}
            onDrop={e => handleDrop(e, col.key)}
            role="region"
            aria-label={`${col.label} column`}
          >
            <div className="column-header">
              <span className="column-title">
                <span className="column-dot" style={{ background: col.color }} />
                {col.label}
              </span>
              <span className="column-count">{tickets.length}</span>
            </div>

            <div className="column-body">
              {tickets.length === 0 ? (
                <div className="column-empty">
                  <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                    <rect x="6" y="8" width="20" height="18" rx="3" stroke="#555875" strokeWidth="1.5"/>
                    <path d="M11 14h10M11 18h6" stroke="#555875" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  No tickets
                </div>
              ) : (
                tickets.map(ticket => (
                  <TicketCard
                    key={ticket._id}
                    ticket={ticket}
                    onMove={onMove}
                    onDelete={onDelete}
                    onDragStart={handleDragStart}
                    snapBack={snapBack === ticket._id}
                  />
                ))
              )}
            </div>
          </div>
        );
      })}
    </main>
  );
}
