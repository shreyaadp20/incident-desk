const AppError = require('../utils/AppError');
const { SEVERITIES, STATUSES } = require('../models/Incident');

const isText = (v, max) => typeof v === 'string' && v.trim().length >= 1 && v.trim().length <= max;

function validateAlertBody(body = {}) {
  const errors = [];
  if (!isText(body.service, 100)) errors.push('service is required (1-100 characters)');
  if (!isText(body.message, 500)) errors.push('message is required (1-500 characters)');
  if (typeof body.severity !== 'string' || !SEVERITIES.includes(body.severity.toLowerCase())) {
    errors.push(`severity must be one of: ${SEVERITIES.join(', ')}`);
  }
  if (body.source !== undefined && !isText(body.source, 100)) {
    errors.push('source must be 1-100 characters when provided');
  }
  return errors;
}

function validateAlert(req, res, next) {
  const errors = validateAlertBody(req.body);
  if (errors.length) return next(new AppError(400, 'Invalid alert', errors));

  req.body = {
    service: req.body.service.trim(),
    message: req.body.message.trim(),
    severity: req.body.severity.toLowerCase(),
    source: req.body.source ? req.body.source.trim() : 'api',
  };
  return next();
}

// Acknowledge / resolve need to know who is acting. `note` is optional.
function validateAction(req, res, next) {
  const { actor, note } = req.body || {};
  const errors = [];
  if (!isText(actor, 50)) errors.push('actor is required (1-50 characters)');
  if (note !== undefined && !isText(note, 300)) errors.push('note must be 1-300 characters when provided');
  if (errors.length) return next(new AppError(400, 'Invalid request', errors));

  req.body = { actor: actor.trim(), note: note ? note.trim() : undefined };
  return next();
}

function validateListQuery(req, res, next) {
  const { status, severity, page, limit } = req.query;
  const errors = [];
  if (status && !STATUSES.includes(status)) errors.push(`status must be one of: ${STATUSES.join(', ')}`);
  if (severity && !SEVERITIES.includes(severity)) errors.push(`severity must be one of: ${SEVERITIES.join(', ')}`);
  if (page !== undefined && !(Number.isInteger(+page) && +page >= 1)) errors.push('page must be a whole number >= 1');
  if (limit !== undefined && !(Number.isInteger(+limit) && +limit >= 1 && +limit <= 100)) {
    errors.push('limit must be a whole number between 1 and 100');
  }
  if (errors.length) return next(new AppError(400, 'Invalid query', errors));
  return next();
}

module.exports = { validateAlertBody, validateAlert, validateAction, validateListQuery };
