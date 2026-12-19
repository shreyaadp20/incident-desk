const mongoose = require('mongoose');

const EVENT_TYPES = [
  'INCIDENT_CREATED',
  'DUPLICATE_ALERT',
  'SEVERITY_UPGRADED',
  'ACKNOWLEDGED',
  'ESCALATED',
  'RESOLVED',
];

// NOTE: no `trim` or `maxlength` on the hashed fields. Mongoose would change the
// stored value after we computed the hash, and verification would then fail.
const timelineEventSchema = new mongoose.Schema({
  incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', required: true },
  seq: { type: Number, required: true }, // 1, 2, 3... per incident
  type: { type: String, enum: EVENT_TYPES, required: true },
  actor: { type: String, required: true },
  details: { type: String, default: '' },
  timestamp: { type: Date, required: true },
  prevHash: { type: String, required: true }, // hash of the previous entry
  hash: { type: String, required: true }, // hash of this entry (includes prevHash)
});

timelineEventSchema.index({ incident: 1, seq: 1 }, { unique: true });

module.exports = mongoose.model('TimelineEvent', timelineEventSchema);
module.exports.EVENT_TYPES = EVENT_TYPES;
