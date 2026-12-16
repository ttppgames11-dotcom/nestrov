import { useState } from 'react';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from './AlertMessage';

export default function ChangePasswordModal({ open, onClose }) {
  const [form, setForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    setForm({ current_password: '', new_password: '', confirm_password: '' });
    setErrors({});
    setAlert({ type: '', message: '' });
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const localErrors = {};
    if (!form.current_password) localErrors.current_password = 'Current password is required.';
    if (!form.new_password) localErrors.new_password = 'New password is required.';
    else if (form.new_password.length < 6) localErrors.new_password = 'Minimum 6 characters required.';
    if (form.confirm_password !== form.new_password) localErrors.confirm_password = 'Passwords do not match.';

    if (Object.keys(localErrors).length > 0) {
      setErrors(localErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    setAlert({ type: '', message: '' });

    try {
      const res = await axiosClient.put('/auth/password', form);
      setAlert({ type: 'success', message: res.data?.message || 'Password updated successfully.' });
      setForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      const parsed = extractApiError(err, 'Unable to update password.');
      setErrors(parsed.errors);
      setAlert({ type: 'danger', message: parsed.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="modal-backdrop fade show" />
      <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content border-0 shadow-lg">
            <div className="modal-header">
              <h5 className="modal-title fw-semibold">
                <i className="bi bi-key me-2 text-primary" />
                Change Password
              </h5>
              <button type="button" className="btn-close" onClick={handleClose} disabled={submitting} />
            </div>
            <form onSubmit={handleSubmit} noValidate>
              <div className="modal-body">
                <AlertMessage
                  type={alert.type}
                  message={alert.message}
                  onClose={() => setAlert({ type: '', message: '' })}
                />

                <div className="mb-3">
                  <label htmlFor="curPwd" className="form-label fw-semibold">Current Password</label>
                  <input
                    id="curPwd"
                    type="password"
                    className={`form-control ${errors.current_password ? 'is-invalid' : ''}`}
                    value={form.current_password}
                    onChange={(e) => setForm((p) => ({ ...p, current_password: e.target.value }))}
                  />
                  {errors.current_password && <div className="invalid-feedback">{errors.current_password}</div>}
                </div>

                <div className="mb-3">
                  <label htmlFor="newPwd" className="form-label fw-semibold">New Password</label>
                  <input
                    id="newPwd"
                    type="password"
                    className={`form-control ${errors.new_password ? 'is-invalid' : ''}`}
                    value={form.new_password}
                    onChange={(e) => setForm((p) => ({ ...p, new_password: e.target.value }))}
                  />
                  {errors.new_password && <div className="invalid-feedback">{errors.new_password}</div>}
                </div>

                <div className="mb-0">
                  <label htmlFor="confPwd" className="form-label fw-semibold">Confirm New Password</label>
                  <input
                    id="confPwd"
                    type="password"
                    className={`form-control ${errors.confirm_password ? 'is-invalid' : ''}`}
                    value={form.confirm_password}
                    onChange={(e) => setForm((p) => ({ ...p, confirm_password: e.target.value }))}
                  />
                  {errors.confirm_password && <div className="invalid-feedback">{errors.confirm_password}</div>}
                </div>
              </div>
              <div className="modal-footer bg-light">
                <button type="button" className="btn btn-outline-secondary" onClick={handleClose} disabled={submitting}>
                  Close
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting && <span className="spinner-border spinner-border-sm me-2" />}
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
