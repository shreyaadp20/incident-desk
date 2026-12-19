const TimelineEvent = require('../models/TimelineEvent');
const { GENESIS_HASH, computeHash, verifyChain } = require('./hashChain');

// Adds one entry to an incident's timeline, linked to the previous entry.
// If two entries are written at the same instant they would pick the same seq;
// the unique index rejects the second one and we simply try again.
async function appendEvent(incidentId, { type, actor = 'system', details = '' }, attempt = 0) {
  const last = await TimelineEvent.findOne({ incident: incidentId }).sort({ seq: -1 }).lean();
  const seq = last ? last.seq + 1 : 1;
  const prevHash = last ? last.hash : GENESIS_HASH;
  const timestamp = new Date();
  const hash = computeHash({ incident: incidentId, seq, type, actor, details, timestamp, prevHash });

  try {
    return await TimelineEvent.create({
      incident: incidentId,
      seq,
      type,
      actor,
      details,
      timestamp,
      prevHash,
      hash,
    });
  } catch (err) {
    if (err.code === 11000 && attempt < 5) {
      return appendEvent(incidentId, { type, actor, details }, attempt + 1);
    }
    throw err;
  }
}

async function getTimeline(incidentId) {
  return TimelineEvent.find({ incident: incidentId }).sort({ seq: 1 }).lean();
}

async function verifyTimeline(incidentId) {
  const events = await getTimeline(incidentId);
  return verifyChain(events);
}

module.exports = { appendEvent, getTimeline, verifyTimeline };
