const { normalizeMessage, buildFingerprint } = require('../../src/services/fingerprint');

describe('normalizeMessage', () => {
  test('replaces numbers so only the pattern remains', () => {
    expect(normalizeMessage('Timeout after 30s on node 7')).toBe('timeout after <n>s on node <n>');
  });

  test('replaces uuids and hex ids', () => {
    expect(normalizeMessage('Job 3f2b8c1e-1a2b-4c3d-8e9f-0123456789ab failed at 0xFF21')).toBe(
      'job <id> failed at <hex>'
    );
  });

  test('ignores case and extra whitespace', () => {
    expect(normalizeMessage('  Disk   FULL ')).toBe('disk full');
  });
});

describe('buildFingerprint', () => {
  test('same service and same pattern give the same fingerprint', () => {
    expect(buildFingerprint('payments-api', 'Latency is 450ms')).toBe(
      buildFingerprint('Payments-API', 'latency is 900ms')
    );
  });

  test('different service gives a different fingerprint', () => {
    expect(buildFingerprint('auth', 'Latency is 450ms')).not.toBe(buildFingerprint('payments', 'Latency is 450ms'));
  });

  test('different problem gives a different fingerprint', () => {
    expect(buildFingerprint('auth', 'Disk is full')).not.toBe(buildFingerprint('auth', 'Memory is full'));
  });
});
