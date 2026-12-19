const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const TimelineEvent = require('../../src/models/TimelineEvent');
const { startDb, clearDb, stopDb } = require('./setup');

const alert = (over = {}) => ({
  service: 'payments-api',
  severity: 'high',
  message: 'Error rate above 25% for 5 minutes',
  ...over,
});

beforeAll(() => {
  process.env.ENABLE_DEMO_TOOLS = 'true';
  return startDb();
});
beforeEach(clearDb);
afterAll(stopDb);

describe('POST /api/alerts', () => {
  test('creates an incident and routes it by severity', async () => {
    const res = await request(app).post('/api/alerts').send(alert({ severity: 'critical' }));
    expect(res.status).toBe(201);
    expect(res.body.deduplicated).toBe(false);
    expect(res.body.incident).toMatchObject({ status: 'open', count: 1, assignedTeam: 'on-call' });
  });

  test('merges an identical alert into the same incident', async () => {
    await request(app).post('/api/alerts').send(alert());
    const res = await request(app).post('/api/alerts').send(alert());
    expect(res.status).toBe(200);
    expect(res.body.deduplicated).toBe(true);
    expect(res.body.incident.count).toBe(2);

    const list = await request(app).get('/api/incidents');
    expect(list.body.total).toBe(1);
  });

  test('treats messages that differ only in numbers as duplicates', async () => {
    await request(app).post('/api/alerts').send(alert({ message: 'Latency is 450ms' }));
    const res = await request(app).post('/api/alerts').send(alert({ message: 'Latency is 910ms' }));
    expect(res.body.deduplicated).toBe(true);
  });

  test('different messages create different incidents', async () => {
    await request(app).post('/api/alerts').send(alert({ message: 'Disk is full' }));
    await request(app).post('/api/alerts').send(alert({ message: 'Memory is full' }));
    const list = await request(app).get('/api/incidents');
    expect(list.body.total).toBe(2);
  });

  test('a more severe duplicate upgrades and re-routes the incident', async () => {
    await request(app).post('/api/alerts').send(alert({ severity: 'high' }));
    const res = await request(app).post('/api/alerts').send(alert({ severity: 'critical' }));
    expect(res.body.incident).toMatchObject({ severity: 'critical', assignedTeam: 'on-call' });
  });

  test('a less severe duplicate does not downgrade the incident', async () => {
    await request(app).post('/api/alerts').send(alert({ severity: 'critical' }));
    const res = await request(app).post('/api/alerts').send(alert({ severity: 'low' }));
    expect(res.body.incident.severity).toBe('critical');
  });

  test('simultaneous identical alerts still produce one incident', async () => {
    await Promise.all(Array.from({ length: 8 }, () => request(app).post('/api/alerts').send(alert())));
    const list = await request(app).get('/api/incidents');
    expect(list.body.total).toBe(1);
    expect(list.body.data[0].count).toBe(8);
  });

  test('rejects an invalid alert with a 400 and clear details', async () => {
    const res = await request(app).post('/api/alerts').send({ service: '', severity: 'urgent' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBe(3);
  });

  test('rejects malformed JSON with a 400', async () => {
    const res = await request(app).post('/api/alerts').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/JSON/);
  });
});

describe('incident workflow', () => {
  const create = async () => (await request(app).post('/api/alerts').send(alert())).body.incident;

  test('open -> acknowledged -> resolved', async () => {
    const inc = await create();

    const ack = await request(app).post(`/api/incidents/${inc._id}/acknowledge`).send({ actor: 'Ravi' });
    expect(ack.status).toBe(200);
    expect(ack.body).toMatchObject({ status: 'acknowledged', acknowledgedBy: 'Ravi' });

    const done = await request(app).post(`/api/incidents/${inc._id}/resolve`).send({ actor: 'Ravi', note: 'Rolled back' });
    expect(done.body).toMatchObject({ status: 'resolved', isActive: false });
  });

  test('cannot acknowledge an incident twice', async () => {
    const inc = await create();
    await request(app).post(`/api/incidents/${inc._id}/acknowledge`).send({ actor: 'Ravi' });
    const again = await request(app).post(`/api/incidents/${inc._id}/acknowledge`).send({ actor: 'Meera' });
    expect(again.status).toBe(409);
  });

  test('cannot act on a resolved incident', async () => {
    const inc = await create();
    await request(app).post(`/api/incidents/${inc._id}/resolve`).send({ actor: 'Ravi' });
    const res = await request(app).post(`/api/incidents/${inc._id}/resolve`).send({ actor: 'Ravi' });
    expect(res.status).toBe(409);
  });

  test('requires an actor name', async () => {
    const inc = await create();
    const res = await request(app).post(`/api/incidents/${inc._id}/acknowledge`).send({});
    expect(res.status).toBe(400);
  });

  test('a new alert after resolution opens a fresh incident', async () => {
    const first = await create();
    await request(app).post(`/api/incidents/${first._id}/resolve`).send({ actor: 'Ravi' });
    const second = (await request(app).post('/api/alerts').send(alert())).body;
    expect(second.deduplicated).toBe(false);
    expect(second.incident._id).not.toBe(first._id);
  });
});

describe('error handling', () => {
  test('unknown incident id gives 404', async () => {
    const res = await request(app).get(`/api/incidents/${new mongoose.Types.ObjectId()}`);
    expect(res.status).toBe(404);
  });

  test('malformed incident id gives 400', async () => {
    const res = await request(app).get('/api/incidents/not-an-id');
    expect(res.status).toBe(400);
  });

  test('unknown route gives a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });

  test('bad filter values give 400', async () => {
    const res = await request(app).get('/api/incidents?status=broken&limit=500');
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBe(2);
  });
});

describe('listing and stats', () => {
  test('filters by status and severity', async () => {
    await request(app).post('/api/alerts').send(alert({ message: 'A', severity: 'low' }));
    await request(app).post('/api/alerts').send(alert({ message: 'B', severity: 'critical' }));
    const res = await request(app).get('/api/incidents?severity=critical');
    expect(res.body.total).toBe(1);
    expect(res.body.data[0].severity).toBe('critical');
  });

  test('paginates', async () => {
    for (const m of ['A', 'B', 'C']) await request(app).post('/api/alerts').send(alert({ message: m }));
    const res = await request(app).get('/api/incidents?limit=2&page=2');
    expect(res.body.data.length).toBe(1);
    expect(res.body.total).toBe(3);
  });

  test('stats count incidents by status and active severity', async () => {
    const a = (await request(app).post('/api/alerts').send(alert({ message: 'A', severity: 'high' }))).body.incident;
    await request(app).post('/api/alerts').send(alert({ message: 'B', severity: 'low' }));
    await request(app).post(`/api/incidents/${a._id}/resolve`).send({ actor: 'Ravi' });

    const res = await request(app).get('/api/incidents/stats/summary');
    expect(res.body.status).toEqual({ open: 1, acknowledged: 0, resolved: 1 });
    expect(res.body.activeBySeverity).toMatchObject({ low: 1, high: 0 });
  });
});

describe('tamper-evident timeline', () => {
  test('records every action in order and verifies as valid', async () => {
    const inc = (await request(app).post('/api/alerts').send(alert())).body.incident;
    await request(app).post('/api/alerts').send(alert());
    await request(app).post(`/api/incidents/${inc._id}/acknowledge`).send({ actor: 'Ravi' });

    const tl = await request(app).get(`/api/incidents/${inc._id}/timeline`);
    expect(tl.body.map((e) => e.type)).toEqual(['INCIDENT_CREATED', 'DUPLICATE_ALERT', 'ACKNOWLEDGED']);
    expect(tl.body[1].prevHash).toBe(tl.body[0].hash);

    const v = await request(app).get(`/api/incidents/${inc._id}/timeline/verify`);
    expect(v.body).toEqual({ valid: true, checked: 3 });
  });

  test('editing an entry in the database breaks verification at that entry', async () => {
    const inc = (await request(app).post('/api/alerts').send(alert())).body.incident;
    await request(app).post('/api/alerts').send(alert());
    await request(app).post(`/api/incidents/${inc._id}/acknowledge`).send({ actor: 'Ravi' });

    await TimelineEvent.collection.updateOne({ incident: new mongoose.Types.ObjectId(inc._id), seq: 2 }, { $set: { actor: 'someone-else' } });

    const v = await request(app).get(`/api/incidents/${inc._id}/timeline/verify`);
    expect(v.body).toMatchObject({ valid: false, brokenAtSeq: 2 });
  });

  test('the demo tamper endpoint makes verification fail', async () => {
    const inc = (await request(app).post('/api/alerts').send(alert())).body.incident;
    const t = await request(app).post(`/api/incidents/${inc._id}/timeline/1/tamper`);
    expect(t.status).toBe(200);
    const v = await request(app).get(`/api/incidents/${inc._id}/timeline/verify`);
    expect(v.body.valid).toBe(false);
  });

  test('demo endpoints are hidden when demo tools are off', async () => {
    process.env.ENABLE_DEMO_TOOLS = 'false';
    const res = await request(app).post('/api/alerts/simulate').send({});
    process.env.ENABLE_DEMO_TOOLS = 'true';
    expect(res.status).toBe(404);
  });

  test('the simulator creates incidents and merges repeats', async () => {
    const res = await request(app).post('/api/alerts/simulate').send({ count: 20 });
    expect(res.status).toBe(200);
    expect(res.body.newIncidents + res.body.mergedAsDuplicates).toBe(20);
    expect(res.body.mergedAsDuplicates).toBeGreaterThan(0); // only 7 sample alerts exist
  });
});
