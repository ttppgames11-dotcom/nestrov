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

  // Follow-up update form state
  const [statusId, setStatusId] = useState('');
  const [message, setMessage] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [submittingUpdate, setSubmittingUpdate] = useState(false);

  // Delete confirmation state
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
            name: leadData.status_name || 'Current Status',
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
    if (!statusId) localErrors.status_id = 'Please select a status.';
    if (!message.trim()) localErrors.message = 'Please enter a call, discussion, or follow-up note.';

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
      setFlash({ type: 'success', message: 'Follow-up update recorded successfully.' });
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
        state: { flash: { type: 'success', message: `Lead "${lead?.name}" deleted successfully.` } },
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
        <div className="spinner-border text-primary" role="status" />
        <p className="text-muted small mt-2">Loading lead details...</p>
      </div>
    );
  }

  if (loadError || !lead) {
    return (
      <div className="card border-0 shadow-sm">
        <div className="card-body text-center py-5">
          <i className="bi bi-shield-exclamation text-danger fs-1 d-block mb-2" />
          <h5 className="fw-semibold">{loadError || 'Lead not found.'}</h5>
          <p className="text-muted small mb-3">
            You may not have access to this lead or it no longer exists.
          </p>
          <Link to="/leads" className="btn btn-primary btn-sm">
            <i className="bi bi-arrow-left me-1" />
            Back to Leads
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
              <li className="breadcrumb-item active">Lead #{lead.id}</li>
            </ol>
          </nav>
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <h3 className="fw-bold mb-0">{lead.name}</h3>
            <StatusBadge
              name={lead.status_name}
              color={lead.status_color}
              isActive={lead.status_is_active}
            />
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Link to="/leads" className="btn btn-outline-secondary">
            <i className="bi bi-arrow-left me-1" />
            Back
          </Link>
          <Link to={`/leads/${lead.id}/edit`} className="btn btn-outline-primary">
            <i className="bi bi-pencil me-1" />
            Edit Lead
          </Link>
          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <i className="bi bi-trash me-1" />
            Delete
          </button>
        </div>
      </div>

      {flash && (
        <AlertMessage type={flash.type} message={flash.message} onClose={() => setFlash(null)} />
      )}

      <div className="row g-4">
        {/* Left column: Lead Profile + Add Update Form */}
        <div className="col-12 col-lg-5">
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-header bg-white py-3 fw-bold">
              <i className="bi bi-person-vcard me-2 text-primary" />
              Lead Information
            </div>
            <div className="card-body">
              <dl className="row mb-0 gy-2">
                <dt className="col-5 text-muted small">Lead ID</dt>
                <dd className="col-7 fw-medium">#{lead.id}</dd>

                <dt className="col-5 text-muted small">Name</dt>
                <dd className="col-7 fw-semibold">{lead.name}</dd>

                <dt className="col-5 text-muted small">Country Code</dt>
                <dd className="col-7 font-monospace">{lead.country_code}</dd>

                <dt className="col-5 text-muted small">Phone Number</dt>
                <dd className="col-7 font-monospace">{lead.phone}</dd>

                <dt className="col-5 text-muted small">Full Phone</dt>
                <dd className="col-7 font-monospace fw-semibold">
                  {lead.country_code} {lead.phone}
                </dd>

                <dt className="col-5 text-muted small">Current Status</dt>
                <dd className="col-7">
                  <StatusBadge
                    name={lead.status_name}
                    color={lead.status_color}
                    isActive={lead.status_is_active}
                  />
                </dd>

                <dt className="col-5 text-muted small">Created By</dt>
                <dd className="col-7">
                  <div>{lead.creator_name || '—'}</div>
                  {lead.creator_email && <small className="text-muted">{lead.creator_email}</small>}
                </dd>

                <dt className="col-5 text-muted small">Created At</dt>
                <dd className="col-7 small text-muted">{formatDateTime(lead.created_at)}</dd>

                <dt className="col-5 text-muted small">Updated At</dt>
                <dd className="col-7 small text-muted mb-0">{formatDateTime(lead.updated_at)}</dd>
              </dl>
            </div>
          </div>

          {/* Add Follow-up Update Form */}
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3 fw-bold">
              <i className="bi bi-chat-left-text me-2 text-primary" />
              Add Follow-up Update
            </div>
            <div className="card-body">
              <form onSubmit={handleAddUpdate} noValidate>
                <div className="mb-3">
                  <label htmlFor="updateStatus" className="form-label fw-semibold">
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
                    <option value="">-- Select Status --</option>
                    {statuses.map((st) => (
                      <option key={st.id} value={String(st.id)}>
                        {st.name}{Number(st.is_active) === 0 ? ' (Inactive — Current)' : ''}
                      </option>
                    ))}
                  </select>
                  {formErrors.status_id && <div className="invalid-feedback">{formErrors.status_id}</div>}
                </div>

                <div className="mb-3">
                  <label htmlFor="updateMessage" className="form-label fw-semibold">
                    Message / Follow-up Note <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="updateMessage"
                    rows={3}
                    className={`form-control ${formErrors.message ? 'is-invalid' : ''}`}
                    placeholder="Summarize the call, discussion, or next steps..."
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
                  <label htmlFor="nextInteractionDate" className="form-label fw-semibold">
                    Next Interaction Date <span className="text-muted fw-normal small">(Optional)</span>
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
                  <i className="bi bi-plus-circle me-1" />
                  Save Update
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Right column: Immutable Follow-up History */}
        <div className="col-12 col-lg-7">
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
              <span className="fw-bold">
                <i className="bi bi-clock-history me-2 text-primary" />
                Follow-up History
              </span>
              <span className="badge text-bg-light text-secondary">
                {updates.length} {updates.length === 1 ? 'entry' : 'entries'} • Read-only audit trail
              </span>
            </div>
            <div className="card-body">
              {updates.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <i className="bi bi-chat-dots fs-1 d-block mb-2" />
                  <p className="mb-0 small">
                    No updates recorded yet. Use the form on the left to log your first follow-up!
                  </p>
                </div>
              ) : (
                <div className="timeline-list">
                  {updates.map((upd) => {
                    const nextBadge = getFollowUpBadge(upd.next_interaction_date);
                    return (
                      <div key={upd.id} className="timeline-item pb-4">
                        <span className="timeline-dot" />
                        <div className="card border bg-light bg-opacity-50">
                          <div className="card-body p-3">
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                <StatusBadge name={upd.status_name} color={upd.status_color} />
                                <span className="small fw-semibold text-dark">
                                  by {upd.updated_by_name || 'User'}
                                </span>
                              </div>
                              <small className="text-muted">
                                <i className="bi bi-clock me-1" />
                                {formatDateTime(upd.created_at)}
                              </small>
                            </div>

                            <p className="mb-2 text-dark" style={{ whiteSpace: 'pre-wrap' }}>
                              {upd.message}
                            </p>

                            {upd.next_interaction_date && (
                              <div className="small d-flex align-items-center gap-2">
                                <span className="text-muted">
                                  <i className="bi bi-calendar-event me-1" />
                                  Next follow-up: <strong>{formatDate(upd.next_interaction_date)}</strong>
                                </span>
                                {nextBadge && (
                                  <span className={`badge text-bg-${nextBadge.variant}`}>
                                    {nextBadge.label}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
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
        title="Delete Lead"
        message={`Are you sure you want to delete "${lead.name}" (${lead.country_code} ${lead.phone})? This action cannot be undone.`}
        confirmLabel="Delete Lead"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
