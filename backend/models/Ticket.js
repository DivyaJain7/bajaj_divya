const mongoose = require('mongoose');

// How long each priority level gets before SLA is considered breached
const SLA_TARGETS = {
  urgent: 60,     // 1 hour
  high:   240,    // 4 hours
  medium: 1440,   // 24 hours
  low:    4320,   // 72 hours
};

// Which status can move to which next status
const ALLOWED_TRANSITIONS = {
  open:        ['in_progress'],
  in_progress: ['open', 'resolved'],
  resolved:    ['in_progress', 'closed'],
  closed:      ['resolved'],
};

const ticketSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      minlength: [3, 'Subject must be at least 3 characters'],
    },

    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
    },

    customerEmail: {
      type: String,
      required: [true, 'Customer email is required'],
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },

    priority: {
      type: String,
      required: [true, 'Priority is required'],
      enum: {
        values: ['low', 'medium', 'high', 'urgent'],
        message: 'Priority must be one of: low, medium, high, urgent',
      },
    },

    status: {
      type: String,
      default: 'open',
      enum: {
        values: ['open', 'in_progress', 'resolved', 'closed'],
        message: 'Status must be one of: open, in_progress, resolved, closed',
      },
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },

    // Only filled in when the ticket reaches "resolved" status
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: false,       // we manage createdAt ourselves
    toJSON:   { virtuals: true },
    toObject: { virtuals: true },
  }
);


// --- Virtual: ageMinutes ---
// How many minutes has this ticket been open?
// For resolved/closed tickets, we freeze the clock at resolvedAt
// so the age doesn't keep growing after the ticket is done.
ticketSchema.virtual('ageMinutes').get(function () {
  const isFinished = this.status === 'resolved' || this.status === 'closed';
  const endTime   = isFinished ? (this.resolvedAt ?? new Date()) : new Date();

  return Math.floor((endTime - this.createdAt) / 60_000);
});


// --- Virtual: slaBreached ---
// Has this ticket blown past its response time target?
//
// • For resolved/closed tickets → did it take longer than the target to resolve?
// • For open/in_progress tickets → has it been sitting longer than the target already?
ticketSchema.virtual('slaBreached').get(function () {
  const target = SLA_TARGETS[this.priority];
  if (!target) return false;

  const isFinished = this.status === 'resolved' || this.status === 'closed';

  if (isFinished) {
    if (!this.resolvedAt) return false;
    const minutesToResolve = Math.floor((this.resolvedAt - this.createdAt) / 60_000);
    return minutesToResolve > target;
  }

  // Still open — check how long it's been waiting
  const minutesWaiting = Math.floor((new Date() - this.createdAt) / 60_000);
  return minutesWaiting > target;
});


// --- Static helpers for status transitions ---

// Returns true if moving from one status to another is a legal move
ticketSchema.statics.isValidTransition = function (from, to) {
  const allowed = ALLOWED_TRANSITIONS[from] ?? [];
  return allowed.includes(to);
};

// Returns the list of statuses a ticket can legally move to from its current one
ticketSchema.statics.getValidNextStatuses = function (currentStatus) {
  return ALLOWED_TRANSITIONS[currentStatus] ?? [];
};

// Expose SLA targets so other parts of the app can reference them
ticketSchema.statics.SLA_TARGETS = SLA_TARGETS;


const Ticket = mongoose.model('Ticket', ticketSchema);
module.exports = Ticket;
