import { useState, useEffect, useCallback } from 'react';
import { api } from './api/tickets';
import StatsStrip from './components/StatsStrip';
import Filters from './components/Filters';
import Board from './components/Board';
import CreateTicketModal from './components/CreateTicketModal';

const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

export default function App() {
  const [tickets, setTickets]   = useState([]);
  const [stats, setStats]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [filters, setFilters]   = useState({ priority: '', breached: false });
  const [toasts, setToasts]     = useState([]);

  // ── Toast helper ──
  const addToast = useCallback((msg, type = 'success') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);

  // ── Fetch tickets ──
  const fetchTickets = useCallback(async () => {
    try {
      const params = {};
      if (filters.priority) params.priority = filters.priority;
      if (filters.breached) params.breached = true;
      const data = await api.getTickets(params);
      setTickets(data);
      setError(null);
    } catch (err) {
      setError(err.error || 'Failed to load tickets');
    }
  }, [filters]);

  // ── Fetch stats ──
  const fetchStats = useCallback(async () => {
    try {
      const data = await api.getStats();
      setStats(data);
    } catch {
      // stats failure is non-critical
    }
  }, []);

  // ── Initial load ──
  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([fetchTickets(), fetchStats()]);
      setLoading(false);
    })();
  }, [fetchTickets, fetchStats]);

  // ── Move ticket status ──
  const handleMove = useCallback(async (ticketId, newStatus) => {
    try {
      const updated = await api.updateStatus(ticketId, newStatus);
      setTickets(prev =>
        prev.map(t => (t._id === updated._id ? updated : t))
      );
      await fetchStats();
      addToast(`Moved to ${newStatus.replace('_', ' ')}`, 'success');
    } catch (err) {
      addToast(err.error || 'Invalid transition', 'error');
    }
  }, [fetchStats, addToast]);

  // ── Drag-and-drop move ──
  const handleDragMove = useCallback(async (ticketId, newStatus) => {
    // Validate if this is a valid transition
    const ticket = tickets.find(t => t._id === ticketId);
    if (!ticket) return false;
    if (!ticket.validTransitions?.includes(newStatus)) return false;
    await handleMove(ticketId, newStatus);
    return true;
  }, [tickets, handleMove]);

  // ── Delete ticket ──
  const handleDelete = useCallback(async (ticketId) => {
    try {
      await api.deleteTicket(ticketId);
      setTickets(prev => prev.filter(t => t._id !== ticketId));
      await fetchStats();
      addToast('Ticket deleted', 'success');
    } catch (err) {
      addToast(err.error || 'Failed to delete ticket', 'error');
    }
  }, [fetchStats, addToast]);

  // ── Create ticket ──
  const handleCreate = useCallback(async (formData) => {
    const ticket = await api.createTicket(formData);
    setTickets(prev => [ticket, ...prev]);
    await fetchStats();
    addToast('Ticket created!', 'success');
  }, [fetchStats, addToast]);

  // ── Group tickets by status ──
  const grouped = STATUSES.reduce((acc, s) => {
    acc[s] = tickets.filter(t => t.status === s);
    return acc;
  }, {});

  return (
    <>
      {/* Header */}
      <header className="header">
        <div className="header-logo">
          <svg viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="7" fill="url(#g1)"/>
            <path d="M7 9h14M7 14h10M7 19h12" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
            <defs>
              <linearGradient id="g1" x1="0" y1="0" x2="28" y2="28">
                <stop stopColor="#6c63ff"/><stop offset="1" stopColor="#60a5fa"/>
              </linearGradient>
            </defs>
          </svg>
          DeskFlow
        </div>
        <div className="header-meta">
          <strong>Divya Jain</strong> · Roll No: 1084<br />
          divyajain230851@acropolis.in
        </div>
        <button id="create-ticket-btn" className="btn-create" onClick={() => setShowModal(true)}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          New Ticket
        </button>
      </header>

      {/* Stats */}
      {stats && <StatsStrip stats={stats} />}

      {/* Filters */}
      <Filters filters={filters} onChange={setFilters} />

      {/* Error */}
      {error && (
        <div className="error-banner">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="7" stroke="#ef4444" strokeWidth="1.5"/>
            <path d="M8 5v3.5M8 11h.01" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          {error}
        </div>
      )}

      {/* Board */}
      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <span>Loading tickets…</span>
        </div>
      ) : (
        <Board
          grouped={grouped}
          onMove={handleMove}
          onDragMove={handleDragMove}
          onDelete={handleDelete}
        />
      )}

      {/* Create Modal */}
      {showModal && (
        <CreateTicketModal
          onClose={() => setShowModal(false)}
          onCreate={handleCreate}
          addToast={addToast}
        />
      )}

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </>
  );
}
