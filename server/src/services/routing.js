const SEVERITY_RANK = { low: 1, medium: 2, high: 3, critical: 4 };

// Which team receives a new incident, by severity.
const TEAM_BY_SEVERITY = {
  critical: 'on-call',
  high: 'platform-team',
  medium: 'support-team',
  low: 'triage-queue',
};

function routeIncident(severity) {
  const team = TEAM_BY_SEVERITY[severity];
  if (!team) throw new Error(`Unknown severity: ${severity}`);
  return team;
}

function isHigherSeverity(candidate, current) {
  return SEVERITY_RANK[candidate] > SEVERITY_RANK[current];
}

module.exports = { SEVERITY_RANK, TEAM_BY_SEVERITY, routeIncident, isHigherSeverity };
