import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import StatusTabs from './components/StatusTabs.jsx';
import IncidentList from './components/IncidentList.jsx';
import IncidentDetail from './components/IncidentDetail.jsx';

const POLL_MS = 5000;

export default function App() {
  const [incidents, setIncidents] = useState([]);
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [actor, setActor] = useState(() => localStorage.getItem('actor') || '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadList = useCallback(async () => {
    try {
      const params = { limit: 50 };
      if (status) params.status = status;
      if (severity) params.severity = severity;
      const [list, s] = await Promise.all([api.listIncidents(params), api.getStats()]);
      setIncidents(list.data);
      setStats(s);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [status, severity]);

  // Load now, then refresh every few seconds so new alerts appear on their own.
  useEffect(() => {
    loadList();
    const timer = setInterval(() => {
      loadList();
      setRefreshKey((k) => k + 1);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [loadList]);

  useEffect(() => {
    localStorage.setItem('actor', actor);
  }, [actor]);

  async function simulate() {
    setSimulating(true);
    setNotice('');
    try {
      const r = await api.simulate(15);
      setNotice(`Sent ${r.sent} alerts: ${r.newIncidents} new incidents, ${r.mergedAsDuplicates} merged as duplicates.`);
      await loadList();
    } catch (e) {
      setError(e.message);
    } finally {
      setSimulating(false);
    }
  }

  const handleError = useCallback((m) => setError(m), []);

  return (
    <div className="app">
      <header className="topbar">
        <h1>Incident desk</h1>
        <div className="topbar-actions">
          <label className="field-inline">
            Your name
            <input value={actor} maxLength={50} placeholder="e.g. Shreya" onChange={(e) => setActor(e.target.value)} />
          </label>
          <button className="btn btn-primary" onClick={simulate} disabled={simulating}>
            {simulating ? 'Sending…' : 'Send test alerts'}
          </button>
        </div>
      </header>

      {error && (
        <div className="banner banner-error" role="alert">
          {error}
          <button className="link" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      {notice && (
        <div className="banner banner-ok" role="status">
          {notice}
          <button className="link" onClick={() => setNotice('')}>Dismiss</button>
        </div>
      )}

      <StatusTabs value={status} counts={stats?.status} onChange={setStatus} />

      <main className="panes">
        <IncidentList
          incidents={incidents}
          selectedId={selectedId}
          severity={severity}
          onSeverity={setSeverity}
          onSelect={setSelectedId}
          onSimulate={simulate}
          simulating={simulating}
        />
        {selectedId ? (
          <IncidentDetail
            id={selectedId}
            actor={actor}
            refreshKey={refreshKey}
            onChanged={loadList}
            onError={handleError}
          />
        ) : (
          <section className="detail-pane detail-empty">
            <p>Select an incident to see its history.</p>
            <p className="muted">Every action is written to a chain of entries, each carrying a fingerprint of the one before it.</p>
          </section>
        )}
      </main>
    </div>
  );
}
