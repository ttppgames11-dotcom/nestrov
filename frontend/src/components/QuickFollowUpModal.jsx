import { useEffect, useState } from 'react';
import axiosClient, { extractApiError } from '../api/axiosClient';
import { ACTIVITY_TYPES } from '../constants/countryCodes';
import { validateFollowUpForm } from '../utils/validators';
import AlertMessage from './AlertMessage';

function addDaysYmd(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function QuickFollowUpModal({ lead, statuses = [], onClose, onSaved }) {
  const [activityType, setActivityType] = useState('call');
  const [statusId, setStatusId] = useState('');
  const [message, setMessage] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [errors, setErrors] = useState({});
  const [alertError, setAlertError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (lead) {
      setActivityType('call');
      setStatusId(String(lead.status_id || ''));
      setMessage('');
      setNextDate('');
      setErrors({});
      setAlertError('');
    }
  }, [lead]);

  if (!lead) return null;

  const selectableStatuses = statuses.filter(
    (s) => Number(s.is_active) === 1 || Number(s.id) === Number(lead.status_id)
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const localErrors = validateFollowUpForm({
      status_id: statusId,
      message,
      next_interaction_date: nextDate,
    });

    if (Object.keys(localErrors).length > 0) {
      setErrors(localErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    setAlertError('');

    try {
      const res = await axiosClient.post(`/leads/${lead.id}/updates`, {
        activity_type: activityType,
        status_id: Number(statusId),
        message: message.trim(),
        next_interaction_date: nextDate || null,
      });
      const updatedLead = res.data?.data?.lead;
      onSaved(updatedLead);
    } catch (err) {
      const parsed = extractApiError(err, 'Failed to save follow-up.');
      setErrors(parsed.errors);
      setAlertError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="modal-backdrop fade show" />
      <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <h5 className="modal-title fs-6 fw-semibold mb-0">Log activity &amp; follow-up</h5>
                <div className="small text-muted tabular-nums">
                  {lead.name}{lead.company ? ` (${lead.company})` : ''} · {lead.country_code} {lead.phone}
                </div>
              </div>
              <button type="button" className="btn-close" disabled={submitting} onClick={onClose} />
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="modal-body">
                <AlertMessage type="danger" message={alertError} onClose={() => setAlertError('')} />

                <div className="row g-3 mb-3">
                  <div className="col-5">
                    <label htmlFor="quickActivityType" className="form-label">
                      Type
                    </label>
                    <select
                      id="quickActivityType"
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

                  <div className="col-7">
                    <label htmlFor="quickStatus" className="form-label">
                      Stage <span className="text-danger">*</span>
                    </label>
                    <select
                      id="quickStatus"
                      className={`form-select ${errors.status_id ? 'is-invalid' : ''}`}
                      value={statusId}
                      onChange={(e) => {
                        setStatusId(e.target.value);
                        if (errors.status_id) setErrors((p) => ({ ...p, status_id: '' }));
                      }}
                    >
                      <option value="">Select status</option>
                      {selectableStatuses.map((st) => (
                        <option key={st.id} value={String(st.id)}>
                          {st.name}{Number(st.is_active) === 0 ? ' (Inactive)' : ''}
                        </option>
                      ))}
                    </select>
                    {errors.status_id && <div className="invalid-feedback">{errors.status_id}</div>}
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="quickMessage" className="form-label">
                    Notes <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="quickMessage"
                    rows={3}
                    className={`form-control ${errors.message ? 'is-invalid' : ''}`}
                    placeholder="Call outcome or discussion notes"
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (errors.message) setErrors((p) => ({ ...p, message: '' }));
                    }}
                    maxLength={2000}
                  />
                  {errors.message && <div className="invalid-feedback">{errors.message}</div>}
                </div>

                <div className="mb-0">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label htmlFor="quickNextDate" className="form-label mb-0">
                      Next follow-up date <span className="text-muted fw-normal">(Optional)</span>
                    </label>
                    <div className="d-flex gap-1">
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm py-0 px-2"
                        onClick={() => setNextDate(addDaysYmd(1))}
                      >
                        Tomorrow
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
                    id="quickNextDate"
                    type="date"
                    className={`form-control ${errors.next_interaction_date ? 'is-invalid' : ''}`}
                    value={nextDate}
                    onChange={(e) => {
                      setNextDate(e.target.value);
                      if (errors.next_interaction_date) {
                        setErrors((p) => ({ ...p, next_interaction_date: '' }));
                      }
                    }}
                  />
                  {errors.next_interaction_date && (
                    <div className="invalid-feedback">{errors.next_interaction_date}</div>
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" disabled={submitting} onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting && <span className="spinner-border spinner-border-sm me-2" />}
                  Save update
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
