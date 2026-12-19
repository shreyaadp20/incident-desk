const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { ingestAlert } = require('../services/incidentService');

const receiveAlert = asyncHandler(async (req, res) => {
  const { incident, deduplicated } = await ingestAlert(req.body);
  // 201 = a new incident was created, 200 = merged into an existing one
  res.status(deduplicated ? 200 : 201).json({ deduplicated, incident });
});

// --- Demo only: fires a batch of realistic alerts so the dashboard has something to show.
const SAMPLE_ALERTS = [
  { service: 'payments-api', severity: 'critical', message: 'Error rate above 25% for the last 5 minutes' },
  { service: 'payments-api', severity: 'high', message: 'Error rate above 25% for the last 5 minutes' },
  { service: 'auth-service', severity: 'high', message: 'Login latency p95 is 4200ms' },
  { service: 'db-primary', severity: 'critical', message: 'Replication lag is 120 seconds' },
  { service: 'checkout-web', severity: 'medium', message: 'Memory usage at 91% on pod 12' },
  { service: 'k8s-node-pool', severity: 'low', message: 'Disk usage at 78% on node 4' },
  { service: 'search-indexer', severity: 'medium', message: 'Queue depth is 5400 messages' },
];

const simulateAlerts = asyncHandler(async (req, res) => {
  const count = Number(req.body?.count ?? 10);
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    throw new AppError(400, 'count must be a whole number between 1 and 50');
  }

  let created = 0;
  let merged = 0;
  for (let i = 0; i < count; i += 1) {
    const sample = SAMPLE_ALERTS[Math.floor(Math.random() * SAMPLE_ALERTS.length)];
    // Vary the numbers so the app has to normalise the message to see they are duplicates.
    const message = sample.message.replace(/\d+/g, (n) => String(Math.max(1, Number(n) + Math.floor(Math.random() * 9))));
    // eslint-disable-next-line no-await-in-loop
    const { deduplicated } = await ingestAlert({ ...sample, message, source: 'simulator' });
    if (deduplicated) merged += 1;
    else created += 1;
  }

  res.json({ sent: count, newIncidents: created, mergedAsDuplicates: merged });
});

module.exports = { receiveAlert, simulateAlerts };
