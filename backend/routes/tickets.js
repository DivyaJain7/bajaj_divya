const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');

// ─────────────────────────────────────────
// Helper: format a ticket document with virtuals
// ─────────────────────────────────────────
function formatTicket(ticket) {
  const obj = ticket.toObject({ virtuals: true });
  return {
    _id: obj._id,
    subject: obj.subject,
    description: obj.description,
    customerEmail: obj.customerEmail,
    priority: obj.priority,
    status: obj.status,
    createdAt: obj.createdAt,
    resolvedAt: obj.resolvedAt || null,
    ageMinutes: obj.ageMinutes,
    slaBreached: obj.slaBreached,
    validTransitions: Ticket.getValidTransitions(obj.status),
  };
}

// ─────────────────────────────────────────
// POST /tickets — Create a ticket
// ─────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { subject, description, customerEmail, priority } = req.body;

    // Manual validation for cleaner errors
    const errors = {};
    if (!subject || subject.trim().length < 3)
      errors.subject = 'Subject is required and must be at least 3 characters';
    if (!description || description.trim().length < 10)
      errors.description = 'Description is required and must be at least 10 characters';
    if (!customerEmail || !/^\S+@\S+\.\S+$/.test(customerEmail))
      errors.customerEmail = 'A valid customer email is required';
    if (!priority || !['low', 'medium', 'high', 'urgent'].includes(priority))
      errors.priority = 'Priority must be one of: low, medium, high, urgent';

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: 'Validation failed', fields: errors });
    }

    const ticket = new Ticket({
      subject: subject.trim(),
      description: description.trim(),
      customerEmail: customerEmail.trim().toLowerCase(),
      priority,
      status: 'open',
    });

    await ticket.save();
    res.status(201).json(formatTicket(ticket));
  } catch (err) {
    if (err.name === 'ValidationError') {
      const fields = {};
      Object.keys(err.errors).forEach((key) => {
        fields[key] = err.errors[key].message;
      });
      return res.status(400).json({ error: 'Validation failed', fields });
    }
    res.status(500).json({ error: 'Failed to create ticket', details: err.message });
  }
});

// ─────────────────────────────────────────
// GET /tickets/stats — Aggregate stats (must be before /:id)
// ─────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const allTickets = await Ticket.find({});

    // Count per status
    const byStatus = { open: 0, in_progress: 0, resolved: 0, closed: 0 };
    // Count per priority
    const byPriority = { low: 0, medium: 0, high: 0, urgent: 0 };
    // SLA breached (open/in_progress tickets past their SLA)
    let slaBreachedCount = 0;

    allTickets.forEach((t) => {
      byStatus[t.status] = (byStatus[t.status] || 0) + 1;
      byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;

      // Use virtual
      const formatted = formatTicket(t);
      if (formatted.slaBreached && t.status !== 'closed') {
        slaBreachedCount++;
      }
    });

    res.json({
      byStatus,
      byPriority,
      slaBreachedCount,
      total: allTickets.length,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats', details: err.message });
  }
});

// ─────────────────────────────────────────
// GET /tickets — List tickets with optional filters
// ?status=open&priority=high&breached=true
// ─────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { status, priority, breached } = req.query;

    // Build MongoDB filter
    const filter = {};
    if (status) {
      if (!['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
        return res.status(400).json({ error: `Invalid status filter: ${status}` });
      }
      filter.status = status;
    }
    if (priority) {
      if (!['low', 'medium', 'high', 'urgent'].includes(priority)) {
        return res.status(400).json({ error: `Invalid priority filter: ${priority}` });
      }
      filter.priority = priority;
    }

    let tickets = await Ticket.find(filter).sort({ createdAt: -1 });

    // Apply breached filter (computed, can't be done in MongoDB query easily)
    if (breached === 'true') {
      tickets = tickets.filter((t) => {
        const fmt = formatTicket(t);
        return fmt.slaBreached;
      });
    }

    res.json(tickets.map(formatTicket));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tickets', details: err.message });
  }
});

// ─────────────────────────────────────────
// PATCH /tickets/:id — Update ticket status
// ─────────────────────────────────────────
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid ticket ID' });
    }

    if (!status) {
      return res.status(400).json({ error: 'Status field is required in the request body' });
    }

    if (!['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
      return res.status(400).json({
        error: `Invalid status: "${status}". Must be one of: open, in_progress, resolved, closed`,
      });
    }

    const ticket = await Ticket.findById(id);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const currentStatus = ticket.status;

    if (currentStatus === status) {
      return res.status(400).json({ error: `Ticket is already in "${status}" status` });
    }

    if (!Ticket.isValidTransition(currentStatus, status)) {
      const allowed = Ticket.getValidTransitions(currentStatus);
      return res.status(400).json({
        error: `Invalid status transition: "${currentStatus}" → "${status}". Allowed transitions from "${currentStatus}": ${allowed.join(', ') || 'none'}`,
      });
    }

    // Handle resolvedAt
    if (status === 'resolved') {
      ticket.resolvedAt = new Date();
    } else if (ticket.resolvedAt && status !== 'resolved' && status !== 'closed') {
      // Moving backward from resolved — clear resolvedAt
      ticket.resolvedAt = null;
    }

    ticket.status = status;
    await ticket.save();

    res.json(formatTicket(ticket));
  } catch (err) {
    res.status(500).json({ error: 'Failed to update ticket', details: err.message });
  }
});

// ─────────────────────────────────────────
// DELETE /tickets/:id — Delete a ticket
// ─────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid ticket ID' });
    }

    const ticket = await Ticket.findByIdAndDelete(id);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    res.json({ message: 'Ticket deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete ticket', details: err.message });
  }
});

module.exports = router;
