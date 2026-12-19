const { routeIncident, isHigherSeverity } = require('../../src/services/routing');

describe('routeIncident', () => {
  test.each([
    ['critical', 'on-call'],
    ['high', 'platform-team'],
    ['medium', 'support-team'],
    ['low', 'triage-queue'],
  ])('%s goes to %s', (severity, team) => {
    expect(routeIncident(severity)).toBe(team);
  });

  test('throws for an unknown severity', () => {
    expect(() => routeIncident('urgent')).toThrow('Unknown severity');
  });
});

describe('isHigherSeverity', () => {
  test('compares by rank', () => {
    expect(isHigherSeverity('critical', 'high')).toBe(true);
    expect(isHigherSeverity('low', 'medium')).toBe(false);
    expect(isHigherSeverity('high', 'high')).toBe(false);
  });
});
