const TABS = [
  { value: '', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'resolved', label: 'Resolved' },
];

export default function StatusTabs({ value, counts, onChange }) {
  const total = counts ? counts.open + counts.acknowledged + counts.resolved : null;
  return (
    <div className="tabs" role="tablist" aria-label="Filter by status">
      {TABS.map((t) => {
        const n = t.value ? counts?.[t.value] : total;
        return (
          <button
            key={t.value || 'all'}
            role="tab"
            aria-selected={value === t.value}
            className={`tab ${value === t.value ? 'is-active' : ''}`}
            onClick={() => onChange(t.value)}
          >
            {t.label}
            {n !== null && n !== undefined && <span className="tab-count">{n}</span>}
          </button>
        );
      })}
    </div>
  );
}
