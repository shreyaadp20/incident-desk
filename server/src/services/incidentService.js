const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const TimelineEvent = require('../models/TimelineEvent');
const AppError = require('../utils/AppError');
const { buildFingerprint } = require('./fingerprint');
const { routeIncident, isHigherSeverity } = require('./routing');
const { appendEvent } = require('./timelineService');

function assertValidId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, 'Incident id is not valid');
}

/**
 * Receives one alert.
 *  - Same fingerprint as an active incident -> merge into it (count + 1)
 *  - Otherwise                               -> create a new incident and route it
 */
async function ingestAlert({ service, severity, message, source = 'api' }) {
  const fingerprint = buildFingerprint(service, message);
  const now = new Date();

  // A few attempts, because two identical alerts can race to create the same incident.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const existing = await Incident.findOneAndUpdate(
      { fingerprint, isActive: true },
      { $inc: { count: 1 }, $set: { lastSeenAt: now } },
      { new: true }
    );

    if (existing) {
      await appendEvent(existing._id, {
        type: 'DUPLICATE_ALERT',
        actor: source,
        details: `Duplicate alert merged (seen ${existing.count} times)`,
      });

      // A duplicate that is more severe than the incident upgrades it and re-routes it.
      if (isHigherSeverity(severity, existing.severity)) {
        const team = routeIncident(severity);
        const previous = existing.severity;
        const upgraded = await Incident.findByIdAndUpdate(
          existing._id,
          { $set: { severity, assignedTeam: team } },
          { new: true }
        );
        await appendEvent(existing._id, {
          type: 'SEVERITY_UPGRADED',
          actor: source,
          details: `Severity raised from ${previous} to ${severity}; routed to ${team}`,
        });
        return { incident: upgraded, deduplicated: true };
      }
      return { incident: existing, deduplicated: true };
    }

    try {
      const team = routeIncident(severity);
      const incident = await Incident.create({
        fingerprint,
        service,
        severity,
        message,
        source,
        assignedTeam: team,
        firstSeenAt: now,
        lastSeenAt: now,
      });
      await appendEvent(incident._id, {
        type: 'INCIDENT_CREATED',
        actor: source,
        details: `${severity} alert from ${service}; routed to ${team}`,
      });
      return { incident, deduplicated: false };
    } catch (err) {
      if (err.code === 11000) continue; // someone else created it first; merge on the next loop
      throw err;
    }
  }

  throw new AppError(503, 'Could not process the alert right now. Please retry.');
}

async function listIncidents({ status, severity, team, service, page = 1, limit = 20 }) {
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (team) filter.assignedTeam = team;
  if (service) filter.service = service;

  const [data, total] = await Promise.all([
    Incident.find(filter)
      .sort({ lastSeenAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return { data, page, limit, total };
}

async function getIncident(id) {
  assertValidId(id);
  const incident = await Incident.findById(id).lean();
  if (!incident) throw new AppError(404, 'Incident not found');
  return incident;
}

// Which current statuses may move to the requested status.
const ALLOWED_FROM = { acknowledged: ['open'], resolved: ['open', 'acknowledged'] };

async function transition(id, to, actor, note) {
  assertValidId(id);
  const now = new Date();

  const update =
    to === 'acknowledged'
      ? { status: 'acknowledged', acknowledgedAt: now, acknowledgedBy: actor }
      : { status: 'resolved', isActive: false, resolvedAt: now, resolvedBy: actor };

  // The status check is part of the query, so the move is atomic:
  // two people clicking at once cannot both succeed.
  const incident = await Incident.findOneAndUpdate(
    { _id: id, status: { $in: ALLOWED_FROM[to] } },
    { $set: update },
    { new: true }
  );

  if (!incident) {
    const current = await Incident.findById(id).select('status').lean();
    if (!current) throw new AppError(404, 'Incident not found');
    throw new AppError(409, `Cannot mark a ${current.status} incident as ${to}`);
  }

  await appendEvent(incident._id, {
    type: to === 'acknowledged' ? 'ACKNOWLEDGED' : 'RESOLVED',
    actor,
    details: note || (to === 'acknowledged' ? `${actor} is working on it` : `Resolved by ${actor}`),
  });

  return incident;
}

const acknowledgeIncident = (id, actor, note) => transition(id, 'acknowledged', actor, note);
const resolveIncident = (id, actor, note) => transition(id, 'resolved', actor, note);

async function getStats() {
  const [byStatus, bySeverity] = await Promise.all([
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
  ]);

  const toMap = (rows, keys) =>
    keys.reduce((acc, k) => ({ ...acc, [k]: rows.find((r) => r._id === k)?.count || 0 }), {});

  return {
    status: toMap(byStatus, Incident.STATUSES),
    activeBySeverity: toMap(bySeverity, Incident.SEVERITIES),
  };
}

// Demo only: edits an entry directly in the database, bypassing the hash.
async function tamperWithEntry(id, seq) {
  assertValidId(id);
  const result = await TimelineEvent.collection.updateOne(
    { incident: new mongoose.Types.ObjectId(id), seq: Number(seq) },
    { $set: { details: 'EDITED OUTSIDE THE APP: this text was changed after it was written' } }
  );
  if (result.matchedCount === 0) throw new AppError(404, 'Timeline entry not found');
}

module.exports = {
  ingestAlert,
  listIncidents,
  getIncident,
  acknowledgeIncident,
  resolveIncident,
  getStats,
  tamperWithEntry,
};
