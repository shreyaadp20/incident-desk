const Incident = require('../models/Incident');
const { appendEvent } = require('./timelineService');

/**
 * ESCALATION  (your part to build, ideally with Code0)
 * ----------------------------------------------------
 * Rule: an incident nobody has acknowledged must be pushed to a more senior team
 * after a waiting time that depends on its severity.
 *
 * What to implement in runEscalationCheck():
 *   1. Find incidents where status === 'open' (nobody acknowledged yet).
 *   2. For each one, work out how long it has been waiting:
 *        waitingSince = lastEscalatedAt || firstSeenAt
 *   3. If now - waitingSince >= ESCALATE_AFTER_MINUTES[severity] and
 *      escalationLevel < MAX_LEVEL:
 *        - escalationLevel += 1
 *        - assignedTeam = ESCALATION_CHAIN[escalationLevel]
 *        - lastEscalatedAt = now
 *        - appendEvent(..., { type: 'ESCALATED', actor: 'system', details: '...' })
 *   4. Make the update atomic (use findOneAndUpdate with a condition on
 *      escalationLevel) so two runs can never escalate the same incident twice.
 *   5. Return the list of incidents that were escalated.
 *
 * Then un-skip the TODO tests in tests/integration/escalation.test.js.
 */

// Minutes an incident may stay unacknowledged before escalating. null = never escalate.
const ESCALATE_AFTER_MINUTES = { critical: 5, high: 15, medium: 30, low: null };

// Level 0 is the team chosen by routing; each escalation moves one step up.
const ESCALATION_CHAIN = ['(routed team)', 'engineering-lead', 'cto-office'];
const MAX_LEVEL = ESCALATION_CHAIN.length - 1;

async function runEscalationCheck(now = new Date()) {
  const severities = Object.keys(ESCALATE_AFTER_MINUTES).filter(
    (severity) => ESCALATE_AFTER_MINUTES[severity] !== null
  );
  const candidates = await Incident.find({
    status: 'open',
    severity: { $in: severities },
    escalationLevel: { $lt: MAX_LEVEL },
  }).lean();
  const escalated = [];

  for (const incident of candidates) {
    const waitingSince = incident.lastEscalatedAt || incident.firstSeenAt;
    const timeoutMs = ESCALATE_AFTER_MINUTES[incident.severity] * 60 * 1000;
    if (now.getTime() - new Date(waitingSince).getTime() < timeoutMs) continue;

    const nextLevel = incident.escalationLevel + 1;
    const nextTeam = ESCALATION_CHAIN[nextLevel];
    const updated = await Incident.findOneAndUpdate(
      {
        _id: incident._id,
        status: 'open',
        severity: incident.severity,
        escalationLevel: incident.escalationLevel,
      },
      {
        $set: {
          escalationLevel: nextLevel,
          assignedTeam: nextTeam,
          lastEscalatedAt: now,
        },
      },
      { new: true }
    );

    if (!updated) continue;

    await appendEvent(updated._id, {
      type: 'ESCALATED',
      actor: 'system',
      details: `Escalated from ${incident.assignedTeam} to ${nextTeam}`,
    });
    escalated.push(updated);
  }

  return escalated;
}

function startEscalationScheduler(intervalMs) {
  const timer = setInterval(() => {
    runEscalationCheck().catch((err) => console.error('Escalation check failed:', err.message));
  }, intervalMs);
  timer.unref(); // do not keep the process alive just for this timer
  return timer;
}

module.exports = {
  ESCALATE_AFTER_MINUTES,
  ESCALATION_CHAIN,
  MAX_LEVEL,
  runEscalationCheck,
  startEscalationScheduler,
};
