import { badgeClass, titleCase } from '../utils.js';

/** Status pill. */
export function Badge({ status, plain = false }) {
  if (!status) return null;
  return (
    <span className={`${badgeClass(status)} ${plain ? 'badge-plain' : ''}`}>
      {titleCase(status)}
    </span>
  );
}

/** Dashboard metric card. */
export function StatCard({ icon: Icon, label, value, note, tint = 'amber' }) {
  const tints = {
    amber: ['#fef3c7', '#b45309'],
    green: ['#dcfce7', '#15803d'],
    blue: ['#dbeafe', '#1d4ed8'],
    purple: ['#ede9fe', '#6d28d9'],
    red: ['#fee2e2', '#b91c1c'],
    slate: ['#e2e8f0', '#475569'],
  };
  const [bg, color] = tints[tint] || tints.amber;

  return (
    <div className="stat">
      <div className="stat-icon" style={{ background: bg, color }}>
        <Icon size={20} />
      </div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {note && <div className="stat-note">{note}</div>}
      </div>
    </div>
  );
}

/** Spinner used while a list is loading. */
export function Loading({ label = 'Loading…' }) {
  return (
    <div className="loading-row">
      <span className="spinner" />
      {label}
    </div>
  );
}

/** Friendly empty / error panel. */
export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">{Icon && <Icon size={24} />}</div>
      <h4>{title}</h4>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}

/**
 * Form field wrapper: label, required marker, inline server-side
 * validation message and an optional hint.
 */
export function Field({ label, required, error, hint, children }) {
  return (
    <div className="field">
      <label>
        {label} {required && <span className="req">*</span>}
      </label>
      {children}
      {error ? (
        <div className="err">{error}</div>
      ) : hint ? (
        <div className="hint">{hint}</div>
      ) : null}
    </div>
  );
}

/** Horizontal bar row used by the dashboard charts. */
export function BarRow({ label, value, max, color }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="bar-row">
      <span className="bar-label">{label}</span>
      <div className="bar-track">
        <div
          className="bar-fill"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span className="bar-val">{value}</span>
    </div>
  );
}
