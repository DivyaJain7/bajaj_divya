const express = require('express');
const serverless = require('serverless-http');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(express.json());

// ── Supabase client (service_role bypasses RLS) ──
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// ── SLA targets in minutes ──
const SLA_MINUTES = { urgent: 60, high: 240, medium: 1440, low: 4320 };

// ── Status transition rules ──
const VALID_TRANSITIONS = {
  open:        ['in_progress'],
  in_progress: ['open', 'resolved'],
  resolved:    ['in_progress', 'closed'],
  closed:      ['resolved'],
};

// ── Compute derived fields server-side ──
function enrichTicket(t) {
  const createdAt = new Date(t.created_at);
  const resolvedAt = t.resolved_at ? new Date(t.resolved_at) : null;
  const isSettled = t.status === 'resolved' || t.status === 'closed';
  const endTime = isSettled ? (resolvedAt || new Date()) : new Date();
  const ageMinutes = Math.floor((endTime - createdAt) / 60000);

  const target = SLA_MINUTES[t.priority];
  let slaBreached = false;
  if (target) {
    if (isSettled) {
      slaBreached = resolvedAt
        ? Math.floor((resolvedAt - createdAt) / 60000) > target
        : false;
    } else {
      slaBreached = ageMinutes > target;
    }
  }

  return {
    _id:           t.id,
    subject:       t.subject,
    description:   t.description,
    customerEmail: t.customer_email,
    priority:      t.priority,
    status:        t.status,
    createdAt:     t.created_at,
    resolvedAt:    t.resolved_at || null,
    ageMinutes,
    slaBreached,
    validTransitions: VALID_TRANSITIONS[t.status] || [],
  };
}

// ────────────────────────────────────────────────────────────────
// POST /api/tickets — Create a ticket
// ────────────────────────────────────────────────────────────────
app.post('/api/tickets', async (req, res) => {
  try {
    const { subject, description, customerEmail, priority } = req.body;
    const errors = {};
    if (!subject || subject.trim().length < 3)
      errors.subject = 'Subject is required and must be at least 3 characters';
    if (!description || description.trim().length < 10)
      errors.description = 'Description is required and must be at least 10 characters';
    if (!customerEmail || !/^\S+@\S+\.\S+$/.test(customerEmail))
      errors.customerEmail = 'A valid customer email is required';
    if (!priority || !['low', 'medium', 'high', 'urgent'].includes(priority))
      errors.priority = 'Priority must be one of: low, medium, high, urgent';
    if (Object.keys(errors).length > 0)
      return res.status(400).json({ error: 'Validation failed', fields: errors });

    const { data, error } = await supabase
      .from('tickets')
      .insert([{
        subject:        subject.trim(),
        description:    description.trim(),
        customer_email: customerEmail.trim().toLowerCase(),
        priority,
        status:         'open',
      }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(enrichTicket(data));
  } catch (err) {
    res.status(500).json({ error: 'Failed to create ticket', details: err.message });
  }
});

// ────────────────────────────────────────────────────────────────
// GET /api/tickets/stats — Aggregate stats
// ────────────────────────────────────────────────────────────────
app.get('/api/tickets/stats', async (req, res) => {
  try {
    const { data, error } = await supabase.from('tickets').select('*');
    if (error) throw error;

    const byStatus   = { open: 0, in_progress: 0, resolved: 0, closed: 0 };
    const byPriority = { low: 0, medium: 0, high: 0, urgent: 0 };
    let slaBreachedCount = 0;

    (data || []).forEach(t => {
      byStatus[t.status]     = (byStatus[t.status] || 0) + 1;
      byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
      const rich = enrichTicket(t);
      if (rich.slaBreached && t.status !== 'closed') slaBreachedCount++;
    });

    res.json({ byStatus, byPriority, slaBreachedCount, total: (data || []).length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats', details: err.message });
  }
});

// ────────────────────────────────────────────────────────────────
// GET /api/tickets — List tickets with optional filters
// ────────────────────────────────────────────────────────────────
app.get('/api/tickets', async (req, res) => {
  try {
    const { status, priority, breached } = req.query;

    if (status && !['open', 'in_progress', 'resolved', 'closed'].includes(status))
      return res.status(400).json({ error: `Invalid status filter: ${status}` });
    if (priority && !['low', 'medium', 'high', 'urgent'].includes(priority))
      return res.status(400).json({ error: `Invalid priority filter: ${priority}` });

    let query = supabase.from('tickets').select('*').order('created_at', { ascending: false });
    if (status)   query = query.eq('status', status);
    if (priority) query = query.eq('priority', priority);

    const { data, error } = await query;
    if (error) throw error;

    let tickets = (data || []).map(enrichTicket);
    if (breached === 'true') tickets = tickets.filter(t => t.slaBreached);

    res.json(tickets);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tickets', details: err.message });
  }
});

// ────────────────────────────────────────────────────────────────
// PATCH /api/tickets/:id — Update status with transition rules
// ────────────────────────────────────────────────────────────────
app.patch('/api/tickets/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status)
      return res.status(400).json({ error: 'Status field is required in the request body' });
    if (!['open', 'in_progress', 'resolved', 'closed'].includes(status))
      return res.status(400).json({ error: `Invalid status: "${status}"` });

    const { data: current, error: fetchErr } = await supabase
      .from('tickets').select('*').eq('id', id).single();
    if (fetchErr || !current)
      return res.status(404).json({ error: 'Ticket not found' });

    if (current.status === status)
      return res.status(400).json({ error: `Ticket is already in "${status}" status` });

    const allowed = VALID_TRANSITIONS[current.status] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        error: `Invalid status transition: "${current.status}" → "${status}". Allowed from "${current.status}": ${allowed.join(', ') || 'none'}`,
      });
    }

    const updates = { status };
    if (status === 'resolved') {
      updates.resolved_at = new Date().toISOString();
    } else if (current.resolved_at && status !== 'closed') {
      updates.resolved_at = null;
    }

    const { data, error } = await supabase
      .from('tickets').update(updates).eq('id', id).select().single();
    if (error) throw error;

    res.json(enrichTicket(data));
  } catch (err) {
    res.status(500).json({ error: 'Failed to update ticket', details: err.message });
  }
});

// ────────────────────────────────────────────────────────────────
// DELETE /api/tickets/:id — Delete a ticket
// ────────────────────────────────────────────────────────────────
app.delete('/api/tickets/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase.from('tickets').delete().eq('id', id);
    if (error) throw error;
    res.json({ message: 'Ticket deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete ticket', details: err.message });
  }
});

// ── Health check ──
app.get('/api', (req, res) => {
  res.json({
    message: 'DeskFlow API is running 🚀',
    student: 'Divya Jain',
    rollNumber: '1084',
    email: 'divyajain230851@acropolis.in',
    database: 'Supabase (PostgreSQL)',
  });
});

// 404
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

module.exports.handler = serverless(app);
