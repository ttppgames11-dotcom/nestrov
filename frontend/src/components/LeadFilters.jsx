export default function LeadFilters({
  search,
  statusId,
  createdBy = '',
  statuses = [],
  creators = [],
  isAdmin = false,
  onSearchChange,
  onStatusChange,
  onCreatedByChange,
  onReset,
  onSubmit,
  extraActions,
}) {
  const hasFilters = Boolean(search || statusId || createdBy);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (onSubmit) onSubmit();
  };

  return (
    <form onSubmit={handleFormSubmit} className="row g-2 align-items-end">
      <div className="col-12 col-md-4 col-lg-4">
        <label htmlFor="leadSearchInput" className="form-label small fw-semibold text-muted mb-1">
          Search by Name or Phone
        </label>
        <div className="input-group">
          <span className="input-group-text bg-white">
            <i className="bi bi-search text-muted" />
          </span>
          <input
            id="leadSearchInput"
            type="text"
            className="form-control"
            placeholder="Search lead name or phone..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      <div className="col-12 col-sm-6 col-md-3 col-lg-3">
        <label htmlFor="leadStatusFilter" className="form-label small fw-semibold text-muted mb-1">
          Filter by Status
        </label>
        <select
          id="leadStatusFilter"
          className="form-select"
          value={statusId}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          <option value="">All Statuses</option>
          {statuses.map((st) => (
            <option key={st.id} value={String(st.id)}>
              {st.name}{Number(st.is_active) === 0 ? ' (Inactive)' : ''}
            </option>
          ))}
        </select>
      </div>

      {isAdmin && creators.length > 0 && onCreatedByChange && (
        <div className="col-12 col-sm-6 col-md-3 col-lg-2">
          <label htmlFor="leadCreatorFilter" className="form-label small fw-semibold text-muted mb-1">
            Creator
          </label>
          <select
            id="leadCreatorFilter"
            className="form-select"
            value={createdBy}
            onChange={(e) => onCreatedByChange(e.target.value)}
          >
            <option value="">All Creators</option>
            {creators.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="col-12 col-md-auto d-flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary">
          <i className="bi bi-funnel me-1" />
          Apply
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary"
          disabled={!hasFilters}
          onClick={onReset}
        >
          <i className="bi bi-x-circle me-1" />
          Reset
        </button>
        {extraActions}
      </div>
    </form>
  );
}
