import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';
import ActivityTypeBadge from './ActivityTypeBadge';
import PriorityTag from './PriorityTag';
import StatusBadge from './StatusBadge';

export default function QuickPreviewDrawer({ leadId, onClose, onLogFollowUp, onStatusUpdated }) {
  const [lead, setLead] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [updatingStage, setUpdatingStage] = useState(false);

  useEffect(() => {
    if (!leadId) return undefined;
    let active = true;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [leadRes, stRes] = await Promise.all([
          axiosClient.get(`/leads/${leadId}`),
          axiosClient.get('/statuses', { params: { active: 1 } }),
        ]);
        if (!active) return;
        setLead(leadRes.data?.data?.lead || null);
        setUpdates(leadRes.data?.data?.updates || []);
        setStatuses(stRes.data?.data?.statuses || []);
      } catch (err) {
        if (active) setError(extractApiError(err, 'Failed to load lead preview.').message);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [leadId]);

  if (!leadId) return null;

  const handleStageChange = async (nextStatusId) => {
    if (!lead || Number(lead.status_id) === Number(nextStatusId)) return;
    setUpdatingStage(true);
    try {
      const res = await axiosClient.patch(`/leads/${lead.id}/status`, {
        status_id: Number(nextStatusId),
      });
      const updated = res.data?.data?.lead;
      const updatedHistory = res.data?.data?.updates;
      if (updated) {
        setLead(updated);
        if (onStatusUpdated) onStatusUpdated(updated);
      }
      if (updatedHistory) setUpdates(updatedHistory);
    } catch (err) {
      setError(extractApiError(err, 'Failed to change stage.').message);
    } finally {
      setUpdatingStage(false);
    }
  };

  return (
    <>
      <div className="crm-drawer-backdrop" onClick={onClose} />
      <aside className="crm-drawer" aria-label="Lead preview">
        <div className="d-flex align-items-center justify-content-between px-4 py-3 border-bottom">
          <div className="fw-semibold">Lead preview</div>
          <button type="button" className="btn-close" aria-label="Close preview" onClick={onClose} />
        </div>

        <div className="flex-grow-1 overflow-auto p-4">
          {loading ? (
            <div className="text-center py-5 text-muted small">Loading</div>
          ) : error ? (
            <div className="alert alert-danger py-2 small">{error}</div>
          ) : lead ? (
            <>
              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <h5 className="mb-1">{lead.name}</h5>
                  <span className="small text-muted tabular-nums">#{lead.id}</span>
                </div>
                {(lead.job_title || lead.company) && (
                  <div className="small text-secondary mb-2">
                    {[lead.job_title, lead.company].filter(Boolean).join(' at ')}
                  </div>
                )}
                <div className="d-flex flex-wrap gap-2">
                  <StatusBadge name={lead.status_name} color={lead.status_color} isActive={lead.status_is_active} />
                  <PriorityTag priority={lead.priority} />
                  {lead.source && <span className="activity-type-pill">{lead.source}</span>}
                </div>
              </div>

              <div className="mb-3 pb-3 border-bottom">
                <label htmlFor="drawerStage" className="form-label">Move stage</label>
                <select
                  id="drawerStage"
                  className="form-select form-select-sm"
                  value={String(lead.status_id)}
                  disabled={updatingStage}
                  onChange={(e) => handleStageChange(Number(e.target.value))}
                >
                  {statuses.map((st) => (
                    <option key={st.id} value={String(st.id)}>
                      {st.name}
                    </option>
                  ))}
                  {Number(lead.status_is_active) === 0 && (
                    <option value={String(lead.status_id)}>{lead.status_name} (Inactive)</option>
                  )}
                </select>
              </div>

              <dl className="row gy-2 small mb-3 pb-3 border-bottom">
                <dt className="col-4 text-muted fw-normal">Phone</dt>
                <dd className="col-8 tabular-nums mb-0">{lead.country_code} {lead.phone}</dd>

                <dt className="col-4 text-muted fw-normal">Email</dt>
                <dd className="col-8 mb-0">{lead.email || '—'}</dd>

                <dt className="col-4 text-muted fw-normal">Deal value</dt>
                <dd className="col-8 tabular-nums fw-medium mb-0">{formatCurrency(lead.deal_value)}</dd>

                <dt className="col-4 text-muted fw-normal">Location</dt>
                <dd className="col-8 mb-0">{lead.city || '—'}</dd>

                <dt className="col-4 text-muted fw-normal">Next follow-up</dt>
                <dd className="col-8 tabular-nums mb-0">
                  {lead.next_interaction_date ? formatDate(lead.next_interaction_date) : '—'}
                </dd>

                <dt className="col-4 text-muted fw-normal">Owner</dt>
                <dd className="col-8 mb-0">{lead.creator_name || '—'}</dd>
              </dl>

              {lead.notes && (
                <div className="mb-3 pb-3 border-bottom">
                  <div className="small text-muted mb-1">Notes</div>
                  <div className="small text-dark" style={{ whiteSpace: 'pre-wrap' }}>{lead.notes}</div>
                </div>
              )}

              <div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="small fw-semibold">Recent activity</span>
                  <span className="small text-muted tabular-nums">{updates.length}</span>
                </div>
                {updates.length === 0 ? (
                  <p className="small text-muted mb-0">No activity recorded yet.</p>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {updates.slice(0, 4).map((u) => (
                      <div key={u.id} className="border rounded-2 p-2 bg-light">
                        <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                          <ActivityTypeBadge type={u.activity_type} />
                          <small className="text-muted tabular-nums">{formatDateTime(u.created_at)}</small>
                        </div>
                        <div className="small text-dark">{u.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        {lead && (
          <div className="p-3 border-top d-flex gap-2 bg-light">
            {onLogFollowUp && (
              <button
                type="button"
                className="btn btn-outline-secondary flex-grow-1"
                onClick={() => onLogFollowUp(lead)}
              >
                Log follow-up
              </button>
            )}
            <Link to={`/leads/${lead.id}`} className="btn btn-primary flex-grow-1" onClick={onClose}>
              Open full record
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
