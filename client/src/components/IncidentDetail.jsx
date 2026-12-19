import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

const EVENT_LABEL = {
  INCIDENT_CREATED: 'Incident created',
  DUPLICATE_ALERT: 'Duplicate alert merged',
  SEVERITY_UPGRADED: 'Severity raised',
  ACKNOWLEDGED: 'Acknowledged',
  ESCALATED: 'Escalated',
  RESOLVED: 'Resolved',
};

const short = (h) => `${h.slice(0, 10)}…`;
const fmt = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' });

export default function IncidentDetail({ id, actor, refreshKey, onChanged, onError }) {
  const [incident, setIncident] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [verify, setVerify] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [inc, tl] = await Promise.all([api.getIncident(id), api.getTimeline(id)]);
      setIncident(inc);
      setTimeline((prev) => {
        // A result is only valid for the timeline it checked, so clear it when entries are added.
        if (prev.length !== tl.length) setVerify(null);
        return tl;
      });
    } catch (e) {
      onError(e.message);
    }
  }, [id, onError]);

  useEffect(() => {
    setIncident(null);
    setTimeline([]);
    setVerify(null);
    setNote('');
  }, [id]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function act(fn) {
    setBusy(true);
    try {
      await fn();
      await load();
      onChanged();
    } catch (e) {
      onError(e.details?.length ? `${e.message}: ${e.details.join(', ')}` : e.message);
    } finally {
      setBusy(false);
    }
  }

  const runVerify = () => act(async () => setVerify(await api.verifyTimeline(id)));
  const tamper = () => act(async () => {
    await api.tamper(id, timeline.length > 1 ? 2 : 1);
    setVerify(null);
  });

  if (!incident) return <section className="detail-pane"><p className="muted">Loading incident…</p></section>;

  const needsName = !actor.trim();
  const canAck = incident.status === 'open';
  const canResolve = incident.status !== 'resolved';

  return (
    <section className="detail-pane" aria-label="Incident details">
      <header className="detail-head">
        <div>
          <h2>{incident.service}</h2>
          <p className="detail-msg">{incident.message}</p>
        </div>
        <span className={`sev-tag sev-${incident.severity}`}>{incident.severity}</span>
      </header>

      <dl className="facts">
        <div><dt>Status</dt><dd><span className={`status status-${incident.status}`}>{incident.status}</span></dd></div>
        <div><dt>Assigned to</dt><dd>{incident.assignedTeam}</dd></div>
        <div><dt>Alerts received</dt><dd>{incident.count}</dd></div>
        <div><dt>First seen</dt><dd>{fmt(incident.firstSeenAt)}</dd></div>
        <div><dt>Last seen</dt><dd>{fmt(incident.lastSeenAt)}</dd></div>
        <div><dt>Escalation level</dt><dd>{incident.escalationLevel}</dd></div>
      </dl>

      {incident.status !== 'resolved' && (
        <div className="actions">
          <input
            className="note-input"
            value={note}
            maxLength={300}
            placeholder="Add a note (optional)"
            aria-label="Note"
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            className="btn"
            disabled={busy || needsName || !canAck}
            onClick={() => act(() => api.acknowledge(id, actor.trim(), note.trim() || undefined).then(() => setNote('')))}
          >
            Acknowledge
          </button>
          <button
            className="btn btn-primary"
            disabled={busy || needsName || !canResolve}
            onClick={() => act(() => api.resolve(id, actor.trim(), note.trim() || undefined).then(() => setNote('')))}
          >
            Mark resolved
          </button>
          {needsName && <p className="hint">Enter your name at the top to acknowledge or resolve incidents.</p>}
        </div>
      )}

      <div className="timeline-head">
        <h3>History</h3>
        <button className="btn" disabled={busy} onClick={runVerify}>Verify history</button>
      </div>

      {verify?.valid && (
        <p className="verify verify-ok" role="status">
          History verified. All {verify.checked} entries are unchanged and correctly linked.
        </p>
      )}
      {verify && !verify.valid && (
        <p className="verify verify-bad" role="alert">
          History has been altered. The chain breaks at entry {verify.brokenAtSeq}: {verify.reason}.
        </p>
      )}

      <ol className="chain">
        {timeline.map((e) => {
          const broken = verify && !verify.valid && verify.brokenAtSeq === e.seq;
          const after = verify && !verify.valid && e.seq > verify.brokenAtSeq;
          return (
            <li key={e._id} className={`node ${broken ? 'node-broken' : ''} ${after ? 'node-after' : ''} ${verify?.valid ? 'node-ok' : ''}`}>
              <div className="node-top">
                <strong>{EVENT_LABEL[e.type] || e.type}</strong>
                <time>{fmt(e.timestamp)}</time>
              </div>
              <p className="node-details">{e.details}</p>
              <p className="node-actor">By {e.actor}</p>
              <p className="hashes">
                <span title={e.hash}>hash {short(e.hash)}</span>
                <span title={e.prevHash}>{e.seq === 1 ? 'first entry' : `linked to ${short(e.prevHash)}`}</span>
              </p>
              {broken && <p className="node-flag">The chain breaks here.</p>}
            </li>
          );
        })}
      </ol>

      <details className="demo">
        <summary>Demo tools</summary>
        <p className="muted">
          Edits an entry directly in the database, the way someone with database access could. Then run
          “Verify history” to see the chain break.
        </p>
        <button className="btn btn-danger" disabled={busy} onClick={tamper}>Edit an entry outside the app</button>
      </details>
    </section>
  );
}
