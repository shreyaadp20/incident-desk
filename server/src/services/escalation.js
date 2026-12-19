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

// eslint-disable-next-line no-unused-vars
async function runEscalationCheck(now = new Date()) {
  // TODO: implement (see the steps above). Until then nothing is escalated.
  return [];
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
