export default function Pagination({ pagination, onPageChange, onPerPageChange }) {
  if (!pagination) return null;

  const {
    current_page: currentPage = 1,
    per_page: perPage = 10,
    total_records: totalRecords = 0,
    total_pages: totalPages = 1,
  } = pagination;

  const startItem = totalRecords === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const endItem = Math.min(currentPage * perPage, totalRecords);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);

    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    return pages;
  };

  return (
    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 px-3 py-3 border-top">
      <div className="d-flex align-items-center gap-3 text-muted small tabular-nums">
        <span>
          Showing {startItem}–{endItem} of {totalRecords}
        </span>
        {onPerPageChange && (
          <div className="d-flex align-items-center gap-2">
            <label htmlFor="perPageSelect" className="mb-0">Per page</label>
            <select
              id="perPageSelect"
              className="form-select form-select-sm w-auto"
              value={perPage}
              onChange={(e) => onPerPageChange(Number(e.target.value))}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <nav aria-label="Pagination">
          <ul className="pagination pagination-sm mb-0 flex-wrap justify-content-center tabular-nums">
            <li className={`page-item ${currentPage <= 1 ? 'disabled' : ''}`}>
              <button
                type="button"
                className="page-link"
                disabled={currentPage <= 1}
                onClick={() => onPageChange(currentPage - 1)}
              >
                Previous
              </button>
            </li>

            {getPageNumbers().map((pageNum) => (
              <li key={pageNum} className={`page-item ${pageNum === currentPage ? 'active' : ''}`}>
                <button
                  type="button"
                  className="page-link"
                  onClick={() => onPageChange(pageNum)}
                >
                  {pageNum}
                </button>
              </li>
            ))}

            <li className={`page-item ${currentPage >= totalPages ? 'disabled' : ''}`}>
              <button
                type="button"
                className="page-link"
                disabled={currentPage >= totalPages}
                onClick={() => onPageChange(currentPage + 1)}
              >
                Next
              </button>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
