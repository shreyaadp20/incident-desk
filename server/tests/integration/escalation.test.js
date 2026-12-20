const Incident = require('../../src/models/Incident');
const { MAX_LEVEL, runEscalationCheck } = require('../../src/services/escalation');
const { getTimeline } = require('../../src/services/timelineService');
const { startDb, clearDb, stopDb } = require('./setup');

const now = new Date('2026-01-01T12:00:00.000Z');
let incidentSequence = 0;

async function createIncident(overrides = {}) {
  return Incident.create({
    fingerprint: `test-fingerprint-${incidentSequence++}`,
    service: 'payments-api',
    severity: 'critical',
    message: 'Error rate above threshold',
    assignedTeam: 'on-call',
    firstSeenAt: new Date(now.getTime() - 5 * 60 * 1000),
    ...overrides,
  });
}

beforeAll(startDb);
beforeEach(async () => {
  incidentSequence = 0;
  await clearDb();
});
afterAll(stopDb);

describe('escalation', () => {
  test('an unacknowledged critical incident escalates after 5 minutes', async () => {
    const incident = await createIncident();

    const escalated = await runEscalationCheck(now);

    expect(escalated).toHaveLength(1);
    expect(String(escalated[0]._id)).toBe(String(incident._id));
    expect(escalated[0]).toMatchObject({
      status: 'open',
      escalationLevel: 1,
      assignedTeam: 'engineering-lead',
      lastEscalatedAt: now,
    });
  });

  test('an acknowledged incident is never escalated', async () => {
    await Promise.all([
      createIncident({ status: 'acknowledged', acknowledgedAt: new Date(now.getTime() - 600000) }),
      createIncident({ status: 'resolved', resolvedAt: new Date(now.getTime() - 600000) }),
    ]);

    expect(await runEscalationCheck(now)).toEqual([]);
  });

  test('uses the last escalation time for the next timeout', async () => {
    const incident = await createIncident({
      escalationLevel: 1,
      assignedTeam: 'engineering-lead',
      firstSeenAt: new Date(now.getTime() - 60 * 60 * 1000),
      lastEscalatedAt: new Date(now.getTime() - 4 * 60 * 1000),
    });

    expect(await runEscalationCheck(now)).toEqual([]);

    const escalated = await runEscalationCheck(new Date(now.getTime() + 60 * 1000));
    expect(escalated).toHaveLength(1);
    expect(String(escalated[0]._id)).toBe(String(incident._id));
    expect(escalated[0]).toMatchObject({
      escalationLevel: 2,
      assignedTeam: 'cto-office',
    });
  });

  test('a low severity incident is never escalated', async () => {
    await createIncident({ severity: 'low', firstSeenAt: new Date(now.getTime() - 60 * 60 * 1000) });

    expect(await runEscalationCheck(now)).toEqual([]);
  });

  test('escalation stops at the top of the chain (MAX_LEVEL)', async () => {
    await createIncident({
      escalationLevel: MAX_LEVEL,
      assignedTeam: 'cto-office',
      lastEscalatedAt: new Date(now.getTime() - 60 * 60 * 1000),
    });

    expect(await runEscalationCheck(now)).toEqual([]);
  });

  test('running the check twice does not escalate the same incident twice', async () => {
    await createIncident();

    const [first, second] = await Promise.all([runEscalationCheck(now), runEscalationCheck(now)]);

    expect(first.length + second.length).toBe(1);
    expect(await Incident.countDocuments({ escalationLevel: 1 })).toBe(1);
  });

  test('every escalation adds an ESCALATED entry to the timeline', async () => {
    const incident = await createIncident();

    await runEscalationCheck(now);

    expect(await getTimeline(incident._id)).toMatchObject([
      {
        type: 'ESCALATED',
        actor: 'system',
        details: 'Escalated from on-call to engineering-lead',
      },
    ]);
  });
});
