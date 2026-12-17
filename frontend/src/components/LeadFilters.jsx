import { LEAD_PRIORITIES, LEAD_SOURCES } from '../constants/countryCodes';

export default function LeadFilters({
  search,
  statusId,
  priority = '',
  source = '',
  createdBy = '',
  sortBy = 'updated_at',
  sortDir = 'desc',
  statuses = [],
  creators = [],
  isAdmin = false,
  hideStatusFilter = false,
  onSearchChange,
  onStatusChange,
  onPriorityChange,
  onSourceChange,
  onCreatedByChange,
  onSortChange,
  onReset,
  onSubmit,
}) {
  const hasFilters = Boolean(
    search || statusId || priority || source || createdBy || sortBy !== 'updated_at' || sortDir !== 'desc'
  );

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (onSubmit) onSubmit();
  };

  return (
    <form onSubmit={handleFormSubmit}>
      <div className="row g-2 align-items-end">
        <div className="col-12 col-md-6 col-xl-4">
          <label htmlFor="leadSearchInput" className="form-label">
            Search
          </label>
          <input
            id="leadSearchInput"
            type="text"
            className="form-control"
            placeholder="Name, phone, company, or email"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        {!hideStatusFilter && (
          <div className="col-6 col-md-3 col-xl-2">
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

        {onPriorityChange && (
          <div className="col-6 col-md-3 col-xl-2">
            <label htmlFor="leadPriorityFilter" className="form-label">
              Priority
            </label>
            <select
              id="leadPriorityFilter"
              className="form-select"
              value={priority}
              onChange={(e) => onPriorityChange(e.target.value)}
            >
              <option value="">All priorities</option>
              {LEAD_PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {onSourceChange && (
          <div className="col-6 col-md-4 col-xl-2">
            <label htmlFor="leadSourceFilter" className="form-label">
              Source
            </label>
            <select
              id="leadSourceFilter"
              className="form-select"
              value={source}
              onChange={(e) => onSourceChange(e.target.value)}
            >
              <option value="">All sources</option>
              {LEAD_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>
        )}

        {isAdmin && creators.length > 0 && onCreatedByChange && (
          <div className="col-6 col-md-4 col-xl-2">
            <label htmlFor="leadCreatorFilter" className="form-label">
              Owner
            </label>
            <select
              id="leadCreatorFilter"
              className="form-select"
              value={createdBy}
              onChange={(e) => onCreatedByChange(e.target.value)}
            >
              <option value="">All owners</option>
              {creators.map((u) => (
                <option key={u.id} value={String(u.id)}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div
        className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center justify-content-between gap-2 pt-3 mt-3 border-top"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        {onSortChange && !hideStatusFilter ? (
          <div className="d-flex align-items-center gap-2">
            <label htmlFor="leadSortSelect" className="form-label mb-0 text-nowrap">
              Sort by
            </label>
            <select
              id="leadSortSelect"
              className="form-select form-select-sm w-auto"
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [sb, sd] = e.target.value.split(':');
                onSortChange(sb, sd);
              }}
            >
              <option value="updated_at:desc">Recently updated</option>
              <option value="created_at:desc">Newest created</option>
              <option value="deal_value:desc">Highest value</option>
              <option value="priority:desc">Highest priority</option>
              <option value="name:asc">Name (A–Z)</option>
              <option value="next_interaction_date:asc">Soonest follow-up</option>
            </select>
          </div>
        ) : (
          <span className="small text-muted">Drag cards between stage columns to update pipeline stage</span>
        )}

        <div className="d-flex gap-2 ms-sm-auto">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            disabled={!hasFilters}
            onClick={onReset}
          >
            Reset
          </button>
          <button type="submit" className="btn btn-primary btn-sm">
            Apply filters
          </button>
        </div>
      </div>
    </form>
  );
}
