export default function LeadFilters({
  search,
  statusId,
  createdBy = '',
  statuses = [],
  creators = [],
  isAdmin = false,
  hideStatusFilter = false,
  onSearchChange,
  onStatusChange,
  onCreatedByChange,
  onReset,
  onSubmit,
}) {
  const hasFilters = Boolean(search || statusId || createdBy);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (onSubmit) onSubmit();
  };

  return (
    <form onSubmit={handleFormSubmit} className="row g-2 align-items-end">
      <div className="col-12 col-md-4">
        <label htmlFor="leadSearchInput" className="form-label">
          Search
        </label>
        <input
          id="leadSearchInput"
          type="text"
          className="form-control"
          placeholder="Name or phone"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      {!hideStatusFilter && (
        <div className="col-12 col-sm-6 col-md-3">
          <label htmlFor="leadStatusFilter" className="form-label">
            Status
          </label>
          <select
            id="leadStatusFilter"
            className="form-select"
            value={statusId}
            onChange={(e) => onStatusChange(e.target.value)}
          >
            <option value="">All statuses</option>
            {statuses.map((st) => (
              <option key={st.id} value={String(st.id)}>
                {st.name}{Number(st.is_active) === 0 ? ' (Inactive)' : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {isAdmin && creators.length > 0 && onCreatedByChange && (
        <div className="col-12 col-sm-6 col-md-3">
          <label htmlFor="leadCreatorFilter" className="form-label">
            Created by
          </label>
          <select
            id="leadCreatorFilter"
            className="form-select"
            value={createdBy}
            onChange={(e) => onCreatedByChange(e.target.value)}
          >
            <option value="">All users</option>
            {creators.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="col-12 col-md-auto d-flex gap-2">
        <button type="submit" className="btn btn-primary">
          Filter
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary"
          disabled={!hasFilters}
          onClick={onReset}
        >
          Reset
        </button>
      </div>
    </form>
  );
}
