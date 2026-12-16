export default function StatusBadge({ name, color = 'secondary', isActive = 1 }) {
  const allowed = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'dark'];
  const variant = allowed.includes(color) ? color : 'secondary';

  return (
    <span className="status-tag">
      <span className={`status-dot status-dot-${variant}`} aria-hidden="true" />
      <span>
        {name || 'Unknown'}
        {Number(isActive) === 0 ? ' (Inactive)' : ''}
      </span>
    </span>
  );
}
