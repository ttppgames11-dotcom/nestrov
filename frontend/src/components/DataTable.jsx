export default function DataTable({
  columns,
  data,
  loading = false,
  error = '',
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction,
  keyField = 'id',
}) {
  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="text-muted small mt-2 mb-0">Loading records...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-5">
        <i className="bi bi-exclamation-octagon text-danger fs-2 d-block mb-2" />
        <p className="text-danger fw-medium mb-2">{error}</p>
        {onRetry && (
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={onRetry}>
            <i className="bi bi-arrow-clockwise me-1" />
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-5">
        <i className="bi bi-inbox text-secondary fs-1 d-block mb-2" />
        <h6 className="fw-semibold mb-1">{emptyTitle}</h6>
        <p className="text-muted small mb-3">{emptyDescription}</p>
        {emptyAction}
      </div>
    );
  }

  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead className="table-light">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={col.headerClassName || ''} style={col.style}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr key={row[keyField] ?? idx}>
              {columns.map((col) => (
                <td key={col.key} className={col.cellClassName || ''}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
