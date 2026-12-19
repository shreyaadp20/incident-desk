const crypto = require('crypto');

// The "previous hash" used by the very first entry of every incident.
const GENESIS_HASH = '0'.repeat(64);

// Hash = SHA-256 over every field of the entry, INCLUDING the previous entry's hash.
// An array is serialised (not an object) so the field order is always the same.
function computeHash({ incident, seq, type, actor, details, timestamp, prevHash }) {
  const payload = JSON.stringify([
    String(incident),
    seq,
    type,
    actor,
    details,
    new Date(timestamp).toISOString(),
    prevHash,
  ]);
  return crypto.createHash('sha256').update(payload).digest('hex');
}

// Walks the entries in order and checks three things for each one:
//   1. seq is 1, 2, 3... with no gaps
//   2. prevHash equals the hash of the entry before it
//   3. recomputing the hash from the entry's own fields gives the stored hash
// Returns the first entry that fails, so the UI can point at it.
function verifyChain(events) {
  let expectedPrev = GENESIS_HASH;

  for (let i = 0; i < events.length; i += 1) {
    const e = events[i];

    if (e.seq !== i + 1) {
      return { valid: false, brokenAtSeq: e.seq, reason: 'Entry is missing or out of order' };
    }
    if (e.prevHash !== expectedPrev) {
      return { valid: false, brokenAtSeq: e.seq, reason: 'Link to the previous entry is broken' };
    }
    if (computeHash(e) !== e.hash) {
      return { valid: false, brokenAtSeq: e.seq, reason: 'Entry contents were changed after it was written' };
    }
    expectedPrev = e.hash;
  }

  return { valid: true, checked: events.length };
}

module.exports = { GENESIS_HASH, computeHash, verifyChain };
