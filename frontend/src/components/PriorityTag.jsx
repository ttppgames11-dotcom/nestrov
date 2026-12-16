const PRIORITY_META = {
  high: { label: 'High', dot: 'danger' },
  medium: { label: 'Medium', dot: 'warning' },
  low: { label: 'Low', dot: 'secondary' },
};

export default function PriorityTag({ priority = 'medium' }) {
  const key = String(priority || 'medium').toLowerCase();
  const meta = PRIORITY_META[key] || PRIORITY_META.medium;

  return (
    <span className="status-tag">
      <span className={`status-dot status-dot-${meta.dot}`} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
