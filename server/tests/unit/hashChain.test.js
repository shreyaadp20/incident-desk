const { GENESIS_HASH, computeHash, verifyChain } = require('../../src/services/hashChain');

// Builds a small valid chain without touching the database.
function buildChain(length) {
  const events = [];
  let prevHash = GENESIS_HASH;
  for (let seq = 1; seq <= length; seq += 1) {
    const e = {
      incident: '64b7f0f2a1b2c3d4e5f60718',
      seq,
      type: 'DUPLICATE_ALERT',
      actor: 'system',
      details: `entry ${seq}`,
      timestamp: new Date(2026, 0, 1, 10, 0, seq),
      prevHash,
    };
    e.hash = computeHash(e);
    events.push(e);
    prevHash = e.hash;
  }
  return events;
}

describe('verifyChain', () => {
  test('accepts an untouched chain', () => {
    expect(verifyChain(buildChain(4))).toEqual({ valid: true, checked: 4 });
  });

  test('accepts an empty chain', () => {
    expect(verifyChain([])).toEqual({ valid: true, checked: 0 });
  });

  test('detects edited contents and points at the edited entry', () => {
    const chain = buildChain(4);
    chain[1].details = 'someone changed this';
    expect(verifyChain(chain)).toMatchObject({ valid: false, brokenAtSeq: 2 });
  });

  test('detects an edit even if the attacker recomputes that one hash', () => {
    const chain = buildChain(4);
    chain[1].details = 'someone changed this';
    chain[1].hash = computeHash(chain[1]); // looks fine on its own...
    // ...but entry 3 still points at the old hash, so the link breaks there
    expect(verifyChain(chain)).toMatchObject({ valid: false, brokenAtSeq: 3 });
  });

  test('detects a deleted entry in the middle', () => {
    const chain = buildChain(4);
    chain.splice(1, 1);
    expect(verifyChain(chain)).toMatchObject({ valid: false, brokenAtSeq: 3 });
  });

  test('detects reordered entries', () => {
    const chain = buildChain(3);
    [chain[0], chain[1]] = [chain[1], chain[0]];
    expect(verifyChain(chain).valid).toBe(false);
  });
});
