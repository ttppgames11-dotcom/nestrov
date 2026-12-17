import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import ActivityTypeBadge from '../components/ActivityTypeBadge';
import AlertMessage from '../components/AlertMessage';
import ConfirmDialog from '../components/ConfirmDialog';
import PriorityTag from '../components/PriorityTag';
import StatusBadge from '../components/StatusBadge';
import { ACTIVITY_FILTER_TABS, ACTIVITY_TYPES } from '../constants/countryCodes';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, formatDateTime, getFollowUpBadge } from '../utils/formatters';
import { validateFollowUpForm } from '../utils/validators';

function addDaysYmd(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function LeadDetailsPage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [lead, setLead] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [statuses, setStatuses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [flash, setFlash] = useState(() => location.state?.flash || null);

  // Composer state
  const [activityType, setActivityType] = useState('call');
  const [statusId, setStatusId] = useState('');
  const [message, setMessage] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [submittingUpdate, setSubmittingUpdate] = useState(false);

  // Timeline filter state
  const [activityFilter, setActivityFilter] = useState('');

  const [changingStage, setChangingStage] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (location.state?.flash) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate]);

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [leadRes, statusRes] = await Promise.all([
        axiosClient.get(`/leads/${id}`),
        axiosClient.get('/statuses', { params: { active: 1 } }),
      ]);

      const leadData = leadRes.data?.data?.lead;
      const updatesData = leadRes.data?.data?.updates || [];
      let statusList = statusRes.data?.data?.statuses || [];

      if (leadData && !statusList.some((s) => Number(s.id) === Number(leadData.status_id))) {
        statusList = [
          ...statusList,
          {
            id: leadData.status_id,
            name: leadData.status_name || 'Current status',
            color: leadData.status_color || 'secondary',
            is_active: 0,
          },
        ];
      }

      setLead(leadData);
      setUpdates(updatesData);
      setStatuses(statusList);
      if (leadData) {
        setStatusId(String(leadData.status_id));
      }
    } catch (err) {
      setLoadError(extractApiError(err, 'Failed to load lead details.').message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleStageSwitch = async (targetStatusId) => {
    if (!lead || Number(lead.status_id) === Number(targetStatusId) || changingStage) return;
    setChangingStage(true);
    setFlash(null);

    try {
      const res = await axiosClient.patch(`/leads/${id}/status`, {
        status_id: Number(targetStatusId),
      });
      const updated = res.data?.data?.lead;
      const updatedHistory = res.data?.data?.updates;
      if (updated) {
        setLead(updated);
        setStatusId(String(updated.status_id));
        setFlash({ type: 'success', message: `Stage updated to ${updated.status_name}.` });
      }
      if (updatedHistory) setUpdates(updatedHistory);
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to change stage.').message });
    } finally {
      setChangingStage(false);
    }
  };

  const handleCopyPhone = async () => {
    if (!lead) return;
    try {
      await navigator.clipboard.writeText(`${lead.country_code}${lead.phone}`);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleAddUpdate = async (e) => {
    e.preventDefault();
    const localErrors = validateFollowUpForm({
      status_id: statusId,
      message,
      next_interaction_date: nextDate,
    });

    if (Object.keys(localErrors).length > 0) {
      setFormErrors(localErrors);
      return;
    }

    setSubmittingUpdate(true);
    setFormErrors({});
    setFlash(null);

    try {
      const res = await axiosClient.post(`/leads/${id}/updates`, {
        activity_type: activityType,
        status_id: Number(statusId),
        message: message.trim(),
        next_interaction_date: nextDate || null,
      });

      const updatedLead = res.data?.data?.lead;
      const updatedHistory = res.data?.data?.updates;
      if (updatedLead) setLead(updatedLead);
      if (updatedHistory) setUpdates(updatedHistory);

      setMessage('');
      setNextDate('');
      setFlash({ type: 'success', message: 'Activity logged.' });
    } catch (err) {
      const parsed = extractApiError(err, 'Failed to save activity.');
      setFormErrors(parsed.errors);
      setFlash({ type: 'danger', message: parsed.message });
    } finally {
      setSubmittingUpdate(false);
    }
  };

  const handleDeleteLead = async () => {
    setDeleting(true);
    try {
      await axiosClient.delete(`/leads/${id}`);
      navigate('/leads', {
        replace: true,
        state: { flash: { type: 'success', message: `Deleted lead "${lead?.name}".` } },
      });
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to delete lead.').message });
      setDeleteDialogOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border spinner-border-sm text-secondary" role="status" />
        <p className="text-muted small mt-2 mb-0">Loading lead record</p>
      </div>
    );
  }

  if (loadError || !lead) {
    return (
      <div className="card">
        <div className="card-body text-center py-5">
          <h5 className="mb-2">{loadError || 'Lead not found'}</h5>
          <p className="text-muted small mb-3">
            You may not have permission to view this lead, or it has been deleted.
          </p>
          <Link to="/leads" className="btn btn-primary btn-sm">
            Back to leads
          </Link>
        </div>
      </div>
    );
  }

  const canModifyLead = isAdmin || Number(lead.created_by) === Number(user?.id);
  const activeStages = statuses.filter((s) => Number(s.is_active) === 1);
  const currentStageIndex = activeStages.findIndex((s) => Number(s.id) === Number(lead.status_id));
  const latestScheduled = updates.find((u) => Boolean(u.next_interaction_date));
  const nextFollowUpBadge = latestScheduled ? getFollowUpBadge(latestScheduled.next_interaction_date) : null;
  const visibleUpdates = activityFilter
    ? updates.filter((u) => (u.activity_type || 'note') === activityFilter)
    : updates;

  return (
    <div>
      {/* Record Header */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-3">
        <div>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb small mb-1">
              <li className="breadcrumb-item">
                <Link to="/leads">Leads</Link>
              </li>
              <li className="breadcrumb-item active tabular-nums">#{lead.id}</li>
            </ol>
          </nav>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h4 className="mb-0 me-1">{lead.name}</h4>
            <StatusBadge
              name={lead.status_name}
              color={lead.status_color}
              isActive={lead.status_is_active}
            />
            <PriorityTag priority={lead.priority} />
            {lead.deal_value !== null && lead.deal_value !== undefined && (
              <span className="status-tag tabular-nums">{formatCurrency(lead.deal_value)}</span>
            )}
          </div>
          {(lead.job_title || lead.company) && (
            <div className="small text-secondary mt-1">
              {[lead.job_title, lead.company].filter(Boolean).join(' at ')}
              {lead.city ? ` · ${lead.city}` : ''}
            </div>
          )}
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Link to="/leads" className="btn btn-outline-secondary">
            All leads
          </Link>
          {canModifyLead && (
            <>
              <Link to={`/leads/${lead.id}/edit`} className="btn btn-outline-secondary">
                Edit details
              </Link>
              <button
                type="button"
                className="btn btn-outline-danger"
                onClick={() => setDeleteDialogOpen(true)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {flash && (
        <AlertMessage type={flash.type} message={flash.message} onClose={() => setFlash(null)} />
      )}

      {/* Stage Progression Bar */}
      {activeStages.length > 0 && (
        <div className="card mb-4">
          <div className="card-body py-3">
            <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-2">
              <span className="small fw-medium text-secondary">Pipeline stage</span>
              <span className="small text-muted">Click any stage to transition lead and record change</span>
            </div>
            <div className="stage-stepper">
              {activeStages.map((st, idx) => {
                const isCurrent = Number(st.id) === Number(lead.status_id);
                const isPassed = currentStageIndex >= 0 && idx < currentStageIndex;
                const dotColor = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'dark'].includes(
                  st.color
                )
                  ? st.color
                  : 'secondary';

                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={changingStage || isCurrent || !canModifyLead}
                    onClick={() => handleStageSwitch(st.id)}
                    className={`stage-step-btn ${isCurrent ? 'is-current' : isPassed ? 'is-passed' : ''}`}
                  >
                    <span className={`status-dot status-dot-${dotColor}`} aria-hidden="true" />
                    <span>{st.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Split Workspace: Record Sidebar (Left) + Activity & Composer (Right) */}
      <div className="row g-3">
        <div className="col-12 col-lg-4">
          <div className="card crm-sticky-panel mb-3">
            <div className="card-header">Contact &amp; deal details</div>
            <div className="card-body">
              <div className="mb-3 pb-3 border-bottom">
                <div className="small text-muted mb-1">Phone number</div>
                <div className="d-flex align-items-center justify-content-between gap-2">
                  <span className="fs-6 fw-semibold tabular-nums">
                    {lead.country_code} {lead.phone}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={handleCopyPhone}
                  >
                    {copiedPhone ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              {latestScheduled?.next_interaction_date && (
                <div className="mb-3 pb-3 border-bottom">
                  <div className="small text-muted mb-1">Scheduled follow-up</div>
                  <div className="d-flex align-items-center justify-content-between">
                    <span className="fw-medium tabular-nums">
                      {formatDate(latestScheduled.next_interaction_date)}
                    </span>
                    {nextFollowUpBadge && (
                      <span
                        className={`small fw-medium ${
                          nextFollowUpBadge.variant === 'danger' ? 'text-danger' : 'text-secondary'
                        }`}
                      >
                        {nextFollowUpBadge.label}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <dl className="row mb-0 gy-2 small crm-kv-list">
                <dt className="col-5 text-muted fw-normal">Lead ID</dt>
                <dd className="col-7 tabular-nums">#{lead.id}</dd>

                <dt className="col-5 text-muted fw-normal">Email</dt>
                <dd className="col-7 text-break">{lead.email || '—'}</dd>

                <dt className="col-5 text-muted fw-normal">Company</dt>
                <dd className="col-7">{lead.company || '—'}</dd>

                <dt className="col-5 text-muted fw-normal">Job title</dt>
                <dd className="col-7">{lead.job_title || '—'}</dd>

                <dt className="col-5 text-muted fw-normal">City</dt>
                <dd className="col-7">{lead.city || '—'}</dd>

                <dt className="col-5 text-muted fw-normal">Source</dt>
                <dd className="col-7">{lead.source || '—'}</dd>

                <dt className="col-5 text-muted fw-normal">Deal value</dt>
                <dd className="col-7 tabular-nums fw-medium">{formatCurrency(lead.deal_value)}</dd>

                <dt className="col-5 text-muted fw-normal">Priority</dt>
                <dd className="col-7"><PriorityTag priority={lead.priority} /></dd>

                <dt className="col-5 text-muted fw-normal">Owner</dt>
                <dd className="col-7">
                  <div>{lead.creator_name || '—'}</div>
                  {lead.creator_email && <div className="text-muted">{lead.creator_email}</div>}
                </dd>

                <dt className="col-5 text-muted fw-normal">Created</dt>
                <dd className="col-7 text-muted tabular-nums">{formatDateTime(lead.created_at)}</dd>

                <dt className="col-5 text-muted fw-normal">Updated</dt>
                <dd className="col-7 text-muted tabular-nums mb-0">{formatDateTime(lead.updated_at)}</dd>
              </dl>

              {lead.notes && (
                <div className="mt-3 pt-3 border-top">
                  <div className="small text-muted mb-1">Background notes</div>
                  <div className="small text-dark" style={{ whiteSpace: 'pre-wrap' }}>
                    {lead.notes}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-8">
          {/* Activity Composer */}
          <div className="card mb-3">
            <div className="card-header">Log activity or follow-up</div>
            <div className="card-body">
              <form onSubmit={handleAddUpdate} noValidate>
                <div className="row g-3 mb-3">
                  <div className="col-6 col-md-3">
                    <label htmlFor="updateActivityType" className="form-label">
                      Activity type
                    </label>
                    <select
                      id="updateActivityType"
                      className="form-select"
                      value={activityType}
                      onChange={(e) => setActivityType(e.target.value)}
                    >
                      {ACTIVITY_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-6 col-md-4">
                    <label htmlFor="updateStatus" className="form-label">
                      Stage <span className="text-danger">*</span>
                    </label>
                    <select
                      id="updateStatus"
                      className={`form-select ${formErrors.status_id ? 'is-invalid' : ''}`}
                      value={statusId}
                      onChange={(e) => {
                        setStatusId(e.target.value);
                        if (formErrors.status_id) setFormErrors((p) => ({ ...p, status_id: '' }));
                      }}
                      required
                    >
                      <option value="">Select status</option>
                      {statuses.map((st) => (
                        <option key={st.id} value={String(st.id)}>
                          {st.name}{Number(st.is_active) === 0 ? ' (Inactive)' : ''}
                        </option>
                      ))}
                    </select>
                    {formErrors.status_id && <div className="invalid-feedback">{formErrors.status_id}</div>}
                  </div>

                  <div className="col-12 col-md-5">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label htmlFor="nextInteractionDate" className="form-label mb-0">
                        Next follow-up <span className="text-muted fw-normal">(Optional)</span>
                      </label>
                      <div className="d-flex gap-1">
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm py-0 px-2"
                          onClick={() => setNextDate(addDaysYmd(1))}
                        >
                          +1d
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm py-0 px-2"
                          onClick={() => setNextDate(addDaysYmd(3))}
                        >
                          +3d
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm py-0 px-2"
                          onClick={() => setNextDate(addDaysYmd(7))}
                        >
                          +7d
                        </button>
                      </div>
                    </div>
                    <input
                      id="nextInteractionDate"
                      type="date"
                      className={`form-control ${formErrors.next_interaction_date ? 'is-invalid' : ''}`}
                      value={nextDate}
                      onChange={(e) => {
                        setNextDate(e.target.value);
                        if (formErrors.next_interaction_date) {
                          setFormErrors((p) => ({ ...p, next_interaction_date: '' }));
                        }
                      }}
                    />
                    {formErrors.next_interaction_date && (
                      <div className="invalid-feedback">{formErrors.next_interaction_date}</div>
                    )}
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="updateMessage" className="form-label">
                    Notes <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="updateMessage"
                    rows={3}
                    className={`form-control ${formErrors.message ? 'is-invalid' : ''}`}
                    placeholder="Call summary, email reply, or meeting outcome"
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (formErrors.message) setFormErrors((p) => ({ ...p, message: '' }));
                    }}
                    maxLength={2000}
                    required
                  />
                  {formErrors.message && <div className="invalid-feedback">{formErrors.message}</div>}
                </div>

                <div className="d-flex justify-content-end">
                  <button type="submit" className="btn btn-primary" disabled={submittingUpdate}>
                    {submittingUpdate && (
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                    )}
                    Save update
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Immutable Follow-up Timeline */}
          <div className="card">
            <div className="card-header d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
              <div className="d-flex align-items-center gap-2">
                <span>Activity timeline</span>
                <span className="small text-muted tabular-nums">({visibleUpdates.length})</span>
              </div>
              <div className="d-flex flex-wrap gap-1">
                {ACTIVITY_FILTER_TABS.map((tab) => (
                  <button
                    key={tab.value || 'all'}
                    type="button"
                    className={`btn btn-sm ${
                      activityFilter === tab.value ? 'btn-primary' : 'btn-outline-secondary'
                    }`}
                    onClick={() => setActivityFilter(tab.value)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="card-body">
              {visibleUpdates.length === 0 ? (
                <div className="text-center py-4 text-muted small">
                  No activity entries matching this filter.
                </div>
              ) : (
                <div className="timeline-list">
                  {visibleUpdates.map((upd) => {
                    const nextBadge = getFollowUpBadge(upd.next_interaction_date);
                    return (
                      <div key={upd.id} className="timeline-item">
                        <span className="timeline-dot" />
                        <div className="border rounded-2 p-3 bg-white">
                          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                            <div className="d-flex align-items-center gap-2 flex-wrap">
                              <ActivityTypeBadge type={upd.activity_type} />
                              <StatusBadge name={upd.status_name} color={upd.status_color} />
                              <span className="small text-secondary">
                                {upd.updated_by_name || 'User'}
                              </span>
                            </div>
                            <small className="text-muted tabular-nums">
                              {formatDateTime(upd.created_at)}
                            </small>
                          </div>

                          <p className="mb-0 text-dark" style={{ whiteSpace: 'pre-wrap' }}>
                            {upd.message}
                          </p>

                          {upd.next_interaction_date && (
                            <div className="small text-muted mt-2 pt-2 border-top d-flex align-items-center gap-2 tabular-nums">
                              <span>
                                Next follow-up:{' '}
                                <strong className="text-dark fw-medium">
                                  {formatDate(upd.next_interaction_date)}
                                </strong>
                              </span>
                              {nextBadge && nextBadge.variant === 'danger' && (
                                <span className="text-danger fw-medium">({nextBadge.label})</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete lead"
        message={`Delete "${lead.name}" (${lead.country_code} ${lead.phone})? This cannot be undone.`}
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
