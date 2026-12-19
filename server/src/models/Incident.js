const mongoose = require('mongoose');

const SEVERITIES = ['low', 'medium', 'high', 'critical'];
const STATUSES = ['open', 'acknowledged', 'resolved'];

const incidentSchema = new mongoose.Schema(
  {
    // Hash of service + normalised message. Alerts with the same fingerprint are duplicates.
    fingerprint: { type: String, required: true },
    service: { type: String, required: true, trim: true, maxlength: 100 },
    severity: { type: String, enum: SEVERITIES, required: true },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    source: { type: String, default: 'api', maxlength: 100 },

    status: { type: String, enum: STATUSES, default: 'open' },
    // true while the incident is not resolved. Used by the unique index below.
    isActive: { type: Boolean, default: true },
    count: { type: Number, default: 1 },

    assignedTeam: { type: String, required: true },
    escalationLevel: { type: Number, default: 0 },
    lastEscalatedAt: { type: Date, default: null },

    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    acknowledgedAt: { type: Date, default: null },
    acknowledgedBy: { type: String, default: null },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: String, default: null },
  },
  { timestamps: true }
);

// Only ONE active incident may exist per fingerprint. This is what makes
// deduplication safe even when two identical alerts arrive at the same moment.
incidentSchema.index({ fingerprint: 1 }, { unique: true, partialFilterExpression: { isActive: true } });
incidentSchema.index({ status: 1, severity: 1, lastSeenAt: -1 });

module.exports = mongoose.model('Incident', incidentSchema);
module.exports.SEVERITIES = SEVERITIES;
module.exports.STATUSES = STATUSES;
