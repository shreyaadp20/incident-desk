const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/incidentService');
const { getTimeline, verifyTimeline } = require('../services/timelineService');
const { runEscalationCheck } = require('../services/escalation');

const list = asyncHandler(async (req, res) => {
  const { status, severity, team, service: svc } = req.query;
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  res.json(await service.listIncidents({ status, severity, team, service: svc, page, limit }));
});

const stats = asyncHandler(async (req, res) => res.json(await service.getStats()));

const getOne = asyncHandler(async (req, res) => res.json(await service.getIncident(req.params.id)));

const timeline = asyncHandler(async (req, res) => {
  await service.getIncident(req.params.id); // 400/404 if the incident is not valid or does not exist
  res.json(await getTimeline(req.params.id));
});

const verify = asyncHandler(async (req, res) => {
  await service.getIncident(req.params.id);
  res.json(await verifyTimeline(req.params.id));
});

const acknowledge = asyncHandler(async (req, res) => {
  res.json(await service.acknowledgeIncident(req.params.id, req.body.actor, req.body.note));
});

const resolve = asyncHandler(async (req, res) => {
  res.json(await service.resolveIncident(req.params.id, req.body.actor, req.body.note));
});

const runEscalation = asyncHandler(async (req, res) => {
  const escalated = await runEscalationCheck();
  res.json({ escalatedCount: escalated.length, escalated });
});

const tamper = asyncHandler(async (req, res) => {
  await service.tamperWithEntry(req.params.id, req.params.seq);
  res.json({ message: 'Entry edited directly in the database. Run verify to see the chain break.' });
});

module.exports = { list, stats, getOne, timeline, verify, acknowledge, resolve, runEscalation, tamper };
