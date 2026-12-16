import { useEffect, useState } from 'react';
import { COUNTRY_CODES } from '../constants/countryCodes';
import { normalizeCountryCode, normalizePhone, validateLeadForm } from '../utils/validators';

export default function LeadForm({
  initialValues = {
    name: '',
    country_code: '+91',
    phone: '',
    status_id: '',
  },
  statuses = [],
  backendErrors = {},
  submitting = false,
  submitLabel = 'Save Lead',
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState({
    name: initialValues.name || '',
    country_code: initialValues.country_code || '+91',
    phone: initialValues.phone || '',
    status_id: initialValues.status_id ? String(initialValues.status_id) : '',
  });
  const [customCodeMode, setCustomCodeMode] = useState(() => {
    const code = initialValues.country_code || '+91';
    return !COUNTRY_CODES.some((c) => c.code === code);
  });
  const [clientErrors, setClientErrors] = useState({});

  useEffect(() => {
    const code = initialValues.country_code || '+91';
    setValues({
      name: initialValues.name || '',
      country_code: code,
      phone: initialValues.phone || '',
      status_id: initialValues.status_id ? String(initialValues.status_id) : '',
    });
    setCustomCodeMode(!COUNTRY_CODES.some((c) => c.code === code));
    setClientErrors({});
  }, [initialValues]);

  // Default to first active status on new lead if status_id is empty
  useEffect(() => {
    if (!values.status_id && statuses.length > 0) {
      const firstActive = statuses.find((s) => Number(s.is_active) === 1);
      if (firstActive) {
        setValues((prev) => ({ ...prev, status_id: String(firstActive.id) }));
      }
    }
  }, [statuses, values.status_id]);

  const errors = { ...clientErrors, ...backendErrors };

  const handleChange = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleCodeSelectChange = (val) => {
    if (val === 'CUSTOM') {
      setCustomCodeMode(true);
      handleChange('country_code', '+');
    } else {
      setCustomCodeMode(false);
      handleChange('country_code', val);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateLeadForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setClientErrors(validationErrors);
      return;
    }

    onSubmit({
      name: values.name.trim(),
      country_code: normalizeCountryCode(values.country_code),
      phone: normalizePhone(values.phone),
      status_id: Number(values.status_id),
    });
  };

  const selectedSelectCode = customCodeMode
    ? 'CUSTOM'
    : COUNTRY_CODES.some((c) => c.code === values.country_code)
      ? values.country_code
      : 'CUSTOM';

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="row g-3">
        <div className="col-12">
          <label htmlFor="leadName" className="form-label fw-semibold">
            Lead Name <span className="text-danger">*</span>
          </label>
          <input
            id="leadName"
            type="text"
            className={`form-control ${errors.name ? 'is-invalid' : ''}`}
            placeholder="e.g., Rahul Sharma"
            value={values.name}
            onChange={(e) => handleChange('name', e.target.value)}
            maxLength={150}
            required
          />
          {errors.name && <div className="invalid-feedback">{errors.name}</div>}
        </div>

        <div className="col-12 col-md-5">
          <label htmlFor="countryCodeSelect" className="form-label fw-semibold">
            Country Code <span className="text-danger">*</span>
          </label>
          <select
            id="countryCodeSelect"
            className={`form-select ${!customCodeMode && errors.country_code ? 'is-invalid' : ''}`}
            value={selectedSelectCode}
            onChange={(e) => handleCodeSelectChange(e.target.value)}
          >
            {COUNTRY_CODES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
            <option value="CUSTOM">Other (Enter custom code)</option>
          </select>

          {customCodeMode && (
            <input
              id="customCountryCode"
              type="text"
              className={`form-control mt-2 ${errors.country_code ? 'is-invalid' : ''}`}
              placeholder="e.g., +880"
              value={values.country_code}
              onChange={(e) => handleChange('country_code', e.target.value)}
              maxLength={10}
            />
          )}
          {errors.country_code && <div className="invalid-feedback d-block">{errors.country_code}</div>}
          <div className="form-text">Stored consistently with leading + (e.g. +91).</div>
        </div>

        <div className="col-12 col-md-7">
          <label htmlFor="leadPhone" className="form-label fw-semibold">
            Phone Number <span className="text-danger">*</span>
          </label>
          <div className="input-group has-validation">
            <span className="input-group-text bg-light fw-semibold">
              {normalizeCountryCode(values.country_code) || '+?'}
            </span>
            <input
              id="leadPhone"
              type="text"
              inputMode="tel"
              className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
              placeholder="e.g., 9876543210"
              value={values.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              maxLength={30}
              required
            />
            {errors.phone && <div className="invalid-feedback">{errors.phone}</div>}
          </div>
          <div className="form-text">Stored as text (6–15 digits). Duplicate country code + phone combinations are blocked.</div>
        </div>

        <div className="col-12">
          <label htmlFor="leadStatus" className="form-label fw-semibold">
            Status <span className="text-danger">*</span>
          </label>
          <select
            id="leadStatus"
            className={`form-select ${errors.status_id ? 'is-invalid' : ''}`}
            value={values.status_id}
            onChange={(e) => handleChange('status_id', e.target.value)}
            required
          >
            <option value="">-- Select Status --</option>
            {statuses.map((st) => (
              <option key={st.id} value={String(st.id)}>
                {st.name}{Number(st.is_active) === 0 ? ' (Inactive — Current)' : ''}
              </option>
            ))}
          </select>
          {errors.status_id && <div className="invalid-feedback">{errors.status_id}</div>}
        </div>
      </div>

      <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
        {onCancel && (
          <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary px-4" disabled={submitting}>
          {submitting && (
            <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
          )}
          <i className="bi bi-check2-circle me-1" />
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
