export default function AlertMessage({ type = 'danger', message, onClose, className = '' }) {
  if (!message) return null;

  return (
    <div
      className={`alert alert-${type} d-flex align-items-center justify-content-between py-2 px-3 mb-3 ${className}`}
      role="alert"
    >
      <span>{message}</span>
      {onClose && (
        <button type="button" className="btn-close ms-3" aria-label="Close" onClick={onClose} />
      )}
    </div>
  );
}
