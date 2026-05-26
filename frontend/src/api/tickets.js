// All API calls go through this single module so there's one place
// to change the base URL, add auth headers, or tweak error handling.
//
// VITE_API_URL is injected at build time via your .env file:
//   VITE_API_URL=https://your-api.onrender.com
// Falls back to localhost for local development.

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';


// ---------------------------------------------------------------------------
// Core fetch wrapper
// Attaches JSON headers, parses the response, and throws a readable error
// if the server returns a non-2xx status so callers don't have to check manually.
// ---------------------------------------------------------------------------
async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const data = await res.json();

  // Surface server-side error messages (validation failures, bad transitions, etc.)
  // as a thrown object so the UI can display them directly.
  if (!res.ok) {
    throw { status: res.status, ...data };
  }

  return data;
}


// ---------------------------------------------------------------------------
// API methods — one per backend endpoint
// ---------------------------------------------------------------------------
export const api = {

  // Fetch all tickets.
  // Any combination of filters can be passed — all are optional.
  //   { status: 'open', priority: 'high', breached: true }
  getTickets(filters = {}) {
    const params = new URLSearchParams();

    if (filters.status)   params.set('status',   filters.status);
    if (filters.priority) params.set('priority', filters.priority);
    if (filters.breached) params.set('breached', 'true');

    const query = params.size ? `?${params}` : '';
    return request(`/tickets${query}`);
  },

  // Fetch the stats strip data:
  // ticket counts per status, per priority, and total SLA breaches.
  getStats() {
    return request('/tickets/stats');
  },

  // Create a new ticket.
  // Expects: { subject, description, customerEmail, priority }
  createTicket(ticketData) {
    return request('/tickets', {
      method: 'POST',
      body: JSON.stringify(ticketData),
    });
  },

  // Move a ticket to a new status.
  // The server enforces transition rules — invalid moves will throw.
  updateStatus(ticketId, newStatus) {
    return request(`/tickets/${ticketId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
  },

  // Permanently delete a ticket by ID.
  deleteTicket(ticketId) {
    return request(`/tickets/${ticketId}`, { method: 'DELETE' });
  },

};
