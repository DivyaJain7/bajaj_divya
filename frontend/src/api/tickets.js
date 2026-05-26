// All API calls go through this module.
// VITE_API_URL is set at build time via environment variable.
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw { status: res.status, ...data };
  return data;
}

export const api = {
  // GET /tickets
  getTickets: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.priority) qs.set('priority', params.priority);
    if (params.breached) qs.set('breached', 'true');
    const query = qs.toString() ? `?${qs}` : '';
    return request(`/tickets${query}`);
  },

  // GET /tickets/stats
  getStats: () => request('/tickets/stats'),

  // POST /tickets
  createTicket: (body) =>
    request('/tickets', { method: 'POST', body: JSON.stringify(body) }),

  // PATCH /tickets/:id
  updateStatus: (id, status) =>
    request(`/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  // DELETE /tickets/:id
  deleteTicket: (id) => request(`/tickets/${id}`, { method: 'DELETE' }),
};
