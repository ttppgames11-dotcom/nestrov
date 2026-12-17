export default function DataTable({
  columns,
  data,
  loading = false,
  error = '',
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting the search or filter criteria.',
  emptyAction,
  renderMobileCard,
  keyField = 'id',
}) {
  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border spinner-border-sm text-secondary" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
        <p className="text-muted small mt-2 mb-0">Loading records</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-5 px-3">
        <p className="text-danger mb-2">{error}</p>
        {onRetry && (
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-5 px-3">
        <p className="fw-medium mb-1">{emptyTitle}</p>
        <p className="text-muted small mb-3">{emptyDescription}</p>
        {emptyAction}
      </div>
    );
  }

  const tableMarkup = (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead>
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

  if (!renderMobileCard) {
    return tableMarkup;
  }

  return (
    <>
      <div className="d-none d-md-block">{tableMarkup}</div>
      <div className="d-md-none">
        {data.map((row, idx) => (
          <div key={row[keyField] ?? idx} className="crm-mobile-card">
            {renderMobileCard(row)}
          </div>
        ))}
      </div>
    </>
  );
}
