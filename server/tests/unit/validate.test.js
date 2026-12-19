const { validateAlertBody } = require('../../src/middleware/validate');

describe('validateAlertBody', () => {
  const valid = { service: 'auth', severity: 'high', message: 'Login is slow' };

  test('accepts a valid alert', () => {
    expect(validateAlertBody(valid)).toEqual([]);
  });

  test('accepts severity in any letter case', () => {
    expect(validateAlertBody({ ...valid, severity: 'HIGH' })).toEqual([]);
  });

  test('rejects an empty body', () => {
    expect(validateAlertBody({}).length).toBe(3);
    expect(validateAlertBody(undefined).length).toBe(3);
  });

  test('rejects an unknown severity', () => {
    expect(validateAlertBody({ ...valid, severity: 'urgent' })[0]).toMatch(/severity/);
  });

  test('rejects whitespace-only and over-long text', () => {
    expect(validateAlertBody({ ...valid, service: '   ' }).length).toBe(1);
    expect(validateAlertBody({ ...valid, message: 'x'.repeat(501) }).length).toBe(1);
  });

  test('rejects non-string values', () => {
    expect(validateAlertBody({ ...valid, service: 42 }).length).toBe(1);
  });
});
