const BASE = import.meta.env.VITE_API_URL || '/api';

// One place that talks to the server. Turns error responses into thrown Errors
// so every component can show them the same way.
async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch {
    throw new Error('Cannot reach the server. Check that the API is running on port 5000.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(body?.error?.message || 'Request failed');
    err.details = body?.error?.details;
    throw err;
  }
  return body;
}

const post = (path, data) => request(path, { method: 'POST', body: JSON.stringify(data || {}) });

export const api = {
  listIncidents: (params) => request(`/incidents?${new URLSearchParams(params)}`),
  getStats: () => request('/incidents/stats/summary'),
  getIncident: (id) => request(`/incidents/${id}`),
  getTimeline: (id) => request(`/incidents/${id}/timeline`),
  verifyTimeline: (id) => request(`/incidents/${id}/timeline/verify`),
  acknowledge: (id, actor, note) => post(`/incidents/${id}/acknowledge`, { actor, note }),
  resolve: (id, actor, note) => post(`/incidents/${id}/resolve`, { actor, note }),
  simulate: (count) => post('/alerts/simulate', { count }),
  tamper: (id, seq) => post(`/incidents/${id}/timeline/${seq}/tamper`),
};
