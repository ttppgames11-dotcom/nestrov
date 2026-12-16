const LABELS = {
  call: 'Call',
  email: 'Email',
  meeting: 'Meeting',
  note: 'Note',
  status_change: 'Stage change',
};

export default function ActivityTypeBadge({ type = 'note' }) {
  const key = String(type || 'note').toLowerCase();
  const label = LABELS[key] || 'Note';

  return (
    <span className="activity-type-pill">
      {label}
    </span>
  );
}
