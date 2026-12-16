export default function StatusBadge({ name, color = 'secondary', isActive = 1 }) {
  const allowed = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'dark'];
  const variant = allowed.includes(color) ? color : 'secondary';
  const darkText = variant === 'warning' || variant === 'info' ? 'text-dark' : '';

  return (
    <span className={`badge rounded-pill text-bg-${variant} ${darkText} px-2 py-1`}>
      {name || 'Unknown'}
      {Number(isActive) === 0 ? ' (Inactive)' : ''}
    </span>
  );
}
