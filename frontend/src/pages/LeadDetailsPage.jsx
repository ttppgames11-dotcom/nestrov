import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { formatDate, formatDateTime, getFollowUpBadge } from '../utils/formatters';

export default function LeadDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [lead, setLead] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [statuses, setStatuses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [flash, setFlash] = useState(() => location.state?.flash || null);

  const [statusId, setStatusId] = useState('');
  const [message, setMessage] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [submittingUpdate, setSubmittingUpdate] = useState(false);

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

  const handleAddUpdate = async (e) => {
    e.preventDefault();
    const localErrors = {};
    if (!statusId) localErrors.status_id = 'Select a status.';
    if (!message.trim()) localErrors.message = 'Enter a follow-up note.';

    if (Object.keys(localErrors).length > 0) {
      setFormErrors(localErrors);
      return;
    }

    setSubmittingUpdate(true);
    setFormErrors({});
    setFlash(null);

    try {
      const res = await axiosClient.post(`/leads/${id}/updates`, {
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
      setFlash({ type: 'success', message: 'Follow-up update saved.' });
    } catch (err) {
      const parsed = extractApiError(err, 'Failed to save follow-up update.');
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
        <p className="text-muted small mt-2 mb-0">Loading lead details</p>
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

  return (
    <div>
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-4">
        <div>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb small mb-1">
              <li className="breadcrumb-item">
                <Link to="/leads">Leads</Link>
              </li>
              <li className="breadcrumb-item active tabular-nums">#{lead.id}</li>
            </ol>
          </nav>
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <h4 className="mb-0">{lead.name}</h4>
            <StatusBadge
              name={lead.status_name}
              color={lead.status_color}
              isActive={lead.status_is_active}
            />
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Link to="/leads" className="btn btn-outline-secondary">
            Back
          </Link>
          <Link to={`/leads/${lead.id}/edit`} className="btn btn-outline-secondary">
            Edit
          </Link>
          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={() => setDeleteDialogOpen(true)}
          >
            Delete
          </button>
        </div>
      </div>

      {flash && (
        <AlertMessage type={flash.type} message={flash.message} onClose={() => setFlash(null)} />
      )}

      <div className="row g-4">
        <div className="col-12 col-lg-5">
          <div className="card mb-4">
            <div className="card-header">Lead information</div>
            <div className="card-body">
              <dl className="row mb-0 gy-2">
                <dt className="col-5 text-muted fw-normal small">Lead ID</dt>
                <dd className="col-7 tabular-nums">#{lead.id}</dd>

                <dt className="col-5 text-muted fw-normal small">Name</dt>
                <dd className="col-7 fw-medium">{lead.name}</dd>

                <dt className="col-5 text-muted fw-normal small">Country code</dt>
                <dd className="col-7 tabular-nums">{lead.country_code}</dd>

                <dt className="col-5 text-muted fw-normal small">Phone</dt>
                <dd className="col-7 tabular-nums">{lead.phone}</dd>

                <dt className="col-5 text-muted fw-normal small">Status</dt>
                <dd className="col-7">
                  <StatusBadge
                    name={lead.status_name}
                    color={lead.status_color}
                    isActive={lead.status_is_active}
                  />
                </dd>

                <dt className="col-5 text-muted fw-normal small">Created by</dt>
                <dd className="col-7">
                  <div>{lead.creator_name || '—'}</div>
                  {lead.creator_email && <small className="text-muted">{lead.creator_email}</small>}
                </dd>

                <dt className="col-5 text-muted fw-normal small">Created</dt>
                <dd className="col-7 small text-muted tabular-nums">{formatDateTime(lead.created_at)}</dd>

                <dt className="col-5 text-muted fw-normal small">Updated</dt>
                <dd className="col-7 small text-muted tabular-nums mb-0">{formatDateTime(lead.updated_at)}</dd>
              </dl>
            </div>
          </div>

          <div className="card">
            <div className="card-header">Add follow-up update</div>
            <div className="card-body">
              <form onSubmit={handleAddUpdate} noValidate>
                <div className="mb-3">
                  <label htmlFor="updateStatus" className="form-label">
                    Status <span className="text-danger">*</span>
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

                <div className="mb-3">
                  <label htmlFor="updateMessage" className="form-label">
                    Message <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="updateMessage"
                    rows={3}
                    className={`form-control ${formErrors.message ? 'is-invalid' : ''}`}
                    placeholder="Notes from call or discussion"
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

                <div className="mb-3">
                  <label htmlFor="nextInteractionDate" className="form-label">
                    Next interaction date <span className="text-muted fw-normal">(Optional)</span>
                  </label>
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

                <button type="submit" className="btn btn-primary w-100" disabled={submittingUpdate}>
                  {submittingUpdate && (
                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                  )}
                  Save update
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-7">
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Follow-up history</span>
              <span className="small text-muted tabular-nums">
                {updates.length} {updates.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>
            <div className="card-body">
              {updates.length === 0 ? (
                <div className="text-center py-5 text-muted small">
                  No updates logged yet.
                </div>
              ) : (
                <div className="timeline-list">
                  {updates.map((upd) => {
                    const nextBadge = getFollowUpBadge(upd.next_interaction_date);
                    return (
                      <div key={upd.id} className="timeline-item">
                        <span className="timeline-dot" />
                        <div className="border rounded-2 p-3 bg-white">
                          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                            <div className="d-flex align-items-center gap-2 flex-wrap">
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
                                Next follow-up: <strong className="text-dark fw-medium">{formatDate(upd.next_interaction_date)}</strong>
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
