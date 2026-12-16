export default function AlertMessage({ type = 'danger', message, onClose, className = '' }) {
  if (!message) return null;

  const iconMap = {
    danger: 'bi-exclamation-triangle-fill',
    success: 'bi-check-circle-fill',
    warning: 'bi-exclamation-circle-fill',
    info: 'bi-info-circle-fill',
  };

  return (
    <div className={`alert alert-${type} d-flex align-items-center justify-content-between shadow-sm ${className}`} role="alert">
      <div className="d-flex align-items-center gap-2">
        <i className={`bi ${iconMap[type] || iconMap.info}`} />
        <span>{message}</span>
      </div>
      {onClose && (
        <button type="button" className="btn-close ms-3" aria-label="Close" onClick={onClose} />
      )}
    </div>
  );
}
