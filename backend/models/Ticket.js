const mongoose = require('mongoose');

// SLA targets in minutes
const SLA_MINUTES = {
  urgent: 60,       // 1 hour
  high: 240,        // 4 hours
  medium: 1440,     // 24 hours
  low: 4320,        // 72 hours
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
      enum: {
        values: ['low', 'medium', 'high', 'urgent'],
        message: 'Priority must be one of: low, medium, high, urgent',
      },
      required: [true, 'Priority is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['open', 'in_progress', 'resolved', 'closed'],
        message: 'Status must be one of: open, in_progress, resolved, closed',
      },
      default: 'open',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    // Disable the default timestamps since we manage createdAt manually
    timestamps: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: ageMinutes
// Stops growing once resolved (uses resolvedAt as end time)
ticketSchema.virtual('ageMinutes').get(function () {
  const endTime =
    this.status === 'resolved' || this.status === 'closed'
      ? this.resolvedAt || new Date()
      : new Date();
  const diffMs = endTime - this.createdAt;
  return Math.floor(diffMs / 60000);
});

// Virtual: slaBreached
ticketSchema.virtual('slaBreached').get(function () {
  const target = SLA_MINUTES[this.priority];
  if (!target) return false;

  if (this.status === 'resolved' || this.status === 'closed') {
    // Breached if it took longer than the target to resolve
    if (!this.resolvedAt) return false;
    const resolutionMinutes = Math.floor((this.resolvedAt - this.createdAt) / 60000);
    return resolutionMinutes > target;
  }

  // For open/in_progress — check age against target
  const age = Math.floor((new Date() - this.createdAt) / 60000);
  return age > target;
});

// Status transition rules
const VALID_TRANSITIONS = {
  open: ['in_progress'],
  in_progress: ['open', 'resolved'],
  resolved: ['in_progress', 'closed'],
  closed: ['resolved'],
};

ticketSchema.statics.isValidTransition = function (from, to) {
  const allowed = VALID_TRANSITIONS[from] || [];
  return allowed.includes(to);
};

ticketSchema.statics.getValidTransitions = function (from) {
  return VALID_TRANSITIONS[from] || [];
};

ticketSchema.statics.SLA_MINUTES = SLA_MINUTES;

const Ticket = mongoose.model('Ticket', ticketSchema);
module.exports = Ticket;
