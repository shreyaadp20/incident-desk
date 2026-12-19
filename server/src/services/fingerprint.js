const crypto = require('crypto');

// Makes two messages that differ only in numbers/ids look identical:
// "Timeout after 30s on node 7" and "timeout after 45s on node 12" -> same text.
function normalizeMessage(message) {
  return String(message)
    .toLowerCase()
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '<id>') // UUIDs
    .replace(/0x[0-9a-f]+/g, '<hex>')
    .replace(/\d+(\.\d+)?/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildFingerprint(service, message) {
  const key = `${String(service).trim().toLowerCase()}|${normalizeMessage(message)}`;
  return crypto.createHash('sha256').update(key).digest('hex');
}

module.exports = { normalizeMessage, buildFingerprint };
