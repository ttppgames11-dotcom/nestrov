import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency, formatDate, getFollowUpBadge } from '../utils/formatters';
import PriorityTag from './PriorityTag';
import StatusBadge from './StatusBadge';

export default function LeadBoard({
  leads = [],
  statuses = [],
  isAdmin = false,
  loading = false,
  error = '',
  updatingId = null,
  onRetry,
  onStatusChange,
  onQuickFollowUp,
  onQuickView,
}) {
  const [draggedLeadId, setDraggedLeadId] = useState(null);
  const [dragOverStatusId, setDragOverStatusId] = useState(null);

  if (loading) {
    return (
      <div className="card">
        <div className="card-body text-center py-5">
          <div className="spinner-border spinner-border-sm text-secondary" role="status" />
          <p className="text-muted small mt-2 mb-0">Loading pipeline</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <div className="card-body text-center py-5">
          <p className="text-danger mb-2">{error}</p>
          {onRetry && (
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onRetry}>
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  const activeStatuses = statuses.filter((s) => Number(s.is_active) === 1);
  const inactiveUsedStatuses = statuses.filter(
    (s) => Number(s.is_active) === 0 && leads.some((l) => Number(l.status_id) === Number(s.id))
  );
  const columns = [...activeStatuses, ...inactiveUsedStatuses];

  const handleDragStart = (e, lead) => {
    setDraggedLeadId(lead.id);
    e.dataTransfer.setData('text/plain', String(lead.id));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedLeadId(null);
    setDragOverStatusId(null);
  };

  const handleDropOnColumn = (e, targetStatusId) => {
    e.preventDefault();
    const droppedId = Number(e.dataTransfer.getData('text/plain') || draggedLeadId);
    setDragOverStatusId(null);
    setDraggedLeadId(null);

    if (!droppedId) return;
    const lead = leads.find((l) => Number(l.id) === droppedId);
    if (!lead || Number(lead.status_id) === Number(targetStatusId)) return;

    onStatusChange(lead, Number(targetStatusId));
  };

  return (
    <div className="pipeline-board">
      {columns.map((col) => {
        const colLeads = leads.filter((l) => Number(l.status_id) === Number(col.id));
        const colValue = colLeads.reduce((sum, item) => sum + (Number(item.deal_value) || 0), 0);
        const isDragOver = Number(dragOverStatusId) === Number(col.id);

        return (
          <div
            key={col.id}
            className={`pipeline-col ${isDragOver ? 'drag-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverStatusId !== col.id) setDragOverStatusId(col.id);
            }}
            onDragLeave={() => {
              if (dragOverStatusId === col.id) setDragOverStatusId(null);
            }}
            onDrop={(e) => handleDropOnColumn(e, col.id)}
          >
            <div className="pipeline-col-header">
              <StatusBadge name={col.name} color={col.color} isActive={col.is_active} />
              <div className="text-end tabular-nums">
                <span className="small text-dark fw-medium">{colLeads.length}</span>
                {colValue > 0 && (
                  <span className="small text-muted ms-2">{formatCurrency(colValue)}</span>
                )}
              </div>
            </div>

            <div className="pipeline-cards">
              {colLeads.length === 0 ? (
                <div className="text-center py-4 text-muted small">
                  No leads
                </div>
              ) : (
                colLeads.map((lead) => {
                  const due = getFollowUpBadge(lead.next_interaction_date);
                  const isUpdating = Number(updatingId) === Number(lead.id);
                  const isDragging = Number(draggedLeadId) === Number(lead.id);

                  return (
                    <div
                      key={lead.id}
                      draggable={!isUpdating}
                      onDragStart={(e) => handleDragStart(e, lead)}
                      onDragEnd={handleDragEnd}
                      className={`pipeline-card ${isDragging ? 'is-dragging' : ''}`}
                    >
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                        <Link to={`/leads/${lead.id}`} className="fw-medium text-dark text-decoration-none">
                          {lead.name}
                        </Link>
                        {lead.deal_value !== null && lead.deal_value !== undefined && (
                          <span className="small fw-semibold text-dark tabular-nums">
                            {formatCurrency(lead.deal_value)}
                          </span>
                        )}
                      </div>

                      {lead.company && (
                        <div className="small text-secondary mb-1 text-truncate">
                          {lead.company}{lead.job_title ? ` · ${lead.job_title}` : ''}
                        </div>
                      )}

                      <div className="small text-muted tabular-nums mb-2">
                        {lead.country_code} {lead.phone}
                      </div>

                      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                        <PriorityTag priority={lead.priority} />
                        {lead.source && <span className="activity-type-pill">{lead.source}</span>}
                      </div>

                      {(lead.next_interaction_date || (isAdmin && lead.creator_name)) && (
                        <div className="small text-muted d-flex flex-wrap justify-content-between gap-1 mb-2 tabular-nums">
                          {isAdmin && lead.creator_name && <span>{lead.creator_name}</span>}
                          {lead.next_interaction_date && (
                            <span className={due?.variant === 'danger' ? 'text-danger fw-medium' : ''}>
                              Due: {formatDate(lead.next_interaction_date)}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="d-flex align-items-center justify-content-between gap-1 pt-2 border-top">
                        <select
                          aria-label={`Change stage for ${lead.name}`}
                          className="form-select form-select-sm py-1"
                          style={{ fontSize: '12px' }}
                          value={String(lead.status_id)}
                          disabled={isUpdating}
                          onChange={(e) => onStatusChange(lead, Number(e.target.value))}
                        >
                          {activeStatuses.map((st) => (
                            <option key={st.id} value={String(st.id)}>
                              {st.name}
                            </option>
                          ))}
                          {Number(col.is_active) === 0 && (
                            <option value={String(col.id)}>{col.name} (Inactive)</option>
                          )}
                        </select>

                        {onQuickView && (
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm flex-shrink-0"
                            onClick={() => onQuickView(lead)}
                          >
                            View
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm flex-shrink-0"
                          onClick={() => onQuickFollowUp(lead)}
                        >
                          Log
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
