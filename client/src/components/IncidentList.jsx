const SEVERITIES = ['critical', 'high', 'medium', 'low'];

function timeAgo(iso) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export default function IncidentList({ incidents, selectedId, severity, onSeverity, onSelect, onSimulate, simulating }) {
  return (
    <section className="list-pane" aria-label="Incidents">
      <div className="list-toolbar">
        <label className="field-inline">
          Severity
          <select value={severity} onChange={(e) => onSeverity(e.target.value)}>
            <option value="">Any</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      {incidents.length === 0 ? (
        <div className="empty">
          <p>No incidents match these filters yet.</p>
          <p className="muted">Send a few test alerts to see repeated alerts merge into a single incident.</p>
          <button className="btn btn-primary" onClick={onSimulate} disabled={simulating}>
            Send test alerts
          </button>
        </div>
      ) : (
        <ul className="incident-list">
          {incidents.map((i) => (
            <li key={i._id}>
              <button
                className={`incident-row sev-${i.severity} ${selectedId === i._id ? 'is-selected' : ''}`}
                onClick={() => onSelect(i._id)}
              >
                <span className="row-top">
                  <span className="service">{i.service}</span>
                  <span className={`status status-${i.status}`}>{i.status}</span>
                </span>
                <span className="row-msg">{i.message}</span>
                <span className="row-meta">
                  <span className={`sev-tag sev-${i.severity}`}>{i.severity}</span>
                  <span>{i.assignedTeam}</span>
                  {i.count > 1 && <span className="count">Seen {i.count} times</span>}
                  <span className="when">{timeAgo(i.lastSeenAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
