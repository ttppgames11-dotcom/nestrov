import { useEffect, useState } from 'react';
import { COUNTRY_CODES, LEAD_PRIORITIES, LEAD_SOURCES } from '../constants/countryCodes';
import { normalizeCountryCode, normalizePhone, validateLeadForm } from '../utils/validators';

export default function LeadForm({
  initialValues = {
    name: '',
    email: '',
    company: '',
    job_title: '',
    country_code: '+91',
    phone: '',
    status_id: '',
    priority: 'medium',
    source: '',
    deal_value: '',
    city: '',
    notes: '',
  },
  statuses = [],
  backendErrors = {},
  submitting = false,
  submitLabel = 'Save lead',
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState({
    name: initialValues.name || '',
    email: initialValues.email || '',
    company: initialValues.company || '',
    job_title: initialValues.job_title || '',
    country_code: initialValues.country_code || '+91',
    phone: initialValues.phone || '',
    status_id: initialValues.status_id ? String(initialValues.status_id) : '',
    priority: initialValues.priority || 'medium',
    source: initialValues.source || '',
    deal_value: initialValues.deal_value !== null && initialValues.deal_value !== undefined ? String(initialValues.deal_value) : '',
    city: initialValues.city || '',
    notes: initialValues.notes || '',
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
      email: initialValues.email || '',
      company: initialValues.company || '',
      job_title: initialValues.job_title || '',
      country_code: code,
      phone: initialValues.phone || '',
      status_id: initialValues.status_id ? String(initialValues.status_id) : '',
      priority: initialValues.priority || 'medium',
      source: initialValues.source || '',
      deal_value: initialValues.deal_value !== null && initialValues.deal_value !== undefined ? String(initialValues.deal_value) : '',
      city: initialValues.city || '',
      notes: initialValues.notes || '',
    });
    setCustomCodeMode(!COUNTRY_CODES.some((c) => c.code === code));
    setClientErrors({});
  }, [initialValues]);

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
      email: values.email.trim() || null,
      company: values.company.trim() || null,
      job_title: values.job_title.trim() || null,
      country_code: normalizeCountryCode(values.country_code),
      phone: normalizePhone(values.phone),
      status_id: Number(values.status_id),
      priority: values.priority || 'medium',
      source: values.source.trim() || null,
      deal_value: values.deal_value !== '' ? Number(values.deal_value) : null,
      city: values.city.trim() || null,
      notes: values.notes.trim() || null,
    });
  };

  const selectedSelectCode = customCodeMode
    ? 'CUSTOM'
    : COUNTRY_CODES.some((c) => c.code === values.country_code)
      ? values.country_code
      : 'CUSTOM';

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="small fw-semibold text-secondary mb-2">Contact information</div>
      <div className="row g-3 mb-4">
        <div className="col-12 col-md-6">
          <label htmlFor="leadName" className="form-label">
            Name <span className="text-danger">*</span>
          </label>
          <input
            id="leadName"
            type="text"
            className={`form-control ${errors.name ? 'is-invalid' : ''}`}
            placeholder="Full name"
            value={values.name}
            onChange={(e) => handleChange('name', e.target.value)}
            maxLength={150}
            required
          />
          {errors.name && <div className="invalid-feedback">{errors.name}</div>}
        </div>

        <div className="col-12 col-md-6">
          <label htmlFor="leadEmail" className="form-label">
            Email
          </label>
          <input
            id="leadEmail"
            type="email"
            className={`form-control ${errors.email ? 'is-invalid' : ''}`}
            placeholder="name@company.com"
            value={values.email}
            onChange={(e) => handleChange('email', e.target.value)}
            maxLength={150}
          />
          {errors.email && <div className="invalid-feedback">{errors.email}</div>}
        </div>

        <div className="col-12 col-md-4">
          <label htmlFor="countryCodeSelect" className="form-label">
            Country code <span className="text-danger">*</span>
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
            <option value="CUSTOM">Other code</option>
          </select>

          {customCodeMode && (
            <input
              id="customCountryCode"
              type="text"
              className={`form-control mt-2 ${errors.country_code ? 'is-invalid' : ''}`}
              placeholder="+880"
              value={values.country_code}
              onChange={(e) => handleChange('country_code', e.target.value)}
              maxLength={10}
            />
          )}
          {errors.country_code && <div className="invalid-feedback d-block">{errors.country_code}</div>}
        </div>

        <div className="col-12 col-md-5">
          <label htmlFor="leadPhone" className="form-label">
            Phone number <span className="text-danger">*</span>
          </label>
          <div className="input-group has-validation">
            <span className="input-group-text bg-light tabular-nums">
              {normalizeCountryCode(values.country_code) || '+'}
            </span>
            <input
              id="leadPhone"
              type="text"
              inputMode="tel"
              className={`form-control tabular-nums ${errors.phone ? 'is-invalid' : ''}`}
              placeholder="9876543210"
              value={values.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              maxLength={30}
              required
            />
            {errors.phone && <div className="invalid-feedback">{errors.phone}</div>}
          </div>
          <div className="form-text">6–15 digits; country code + phone must be unique.</div>
        </div>

        <div className="col-12 col-md-3">
          <label htmlFor="leadCity" className="form-label">
            City
          </label>
          <input
            id="leadCity"
            type="text"
            className="form-control"
            placeholder="Mumbai"
            value={values.city}
            onChange={(e) => handleChange('city', e.target.value)}
            maxLength={100}
          />
        </div>
      </div>

      <div className="small fw-semibold text-secondary mb-2 pt-3 border-top">Organization &amp; deal details</div>
      <div className="row g-3">
        <div className="col-12 col-md-6">
          <label htmlFor="leadCompany" className="form-label">
            Company
          </label>
          <input
            id="leadCompany"
            type="text"
            className={`form-control ${errors.company ? 'is-invalid' : ''}`}
            placeholder="Company name"
            value={values.company}
            onChange={(e) => handleChange('company', e.target.value)}
            maxLength={150}
          />
          {errors.company && <div className="invalid-feedback">{errors.company}</div>}
        </div>

        <div className="col-12 col-md-6">
          <label htmlFor="leadJobTitle" className="form-label">
            Job title
          </label>
          <input
            id="leadJobTitle"
            type="text"
            className={`form-control ${errors.job_title ? 'is-invalid' : ''}`}
            placeholder="Operations Lead"
            value={values.job_title}
            onChange={(e) => handleChange('job_title', e.target.value)}
            maxLength={100}
          />
          {errors.job_title && <div className="invalid-feedback">{errors.job_title}</div>}
        </div>

        <div className="col-12 col-sm-6 col-md-3">
          <label htmlFor="leadStatus" className="form-label">
            Status <span className="text-danger">*</span>
          </label>
          <select
            id="leadStatus"
            className={`form-select ${errors.status_id ? 'is-invalid' : ''}`}
            value={values.status_id}
            onChange={(e) => handleChange('status_id', e.target.value)}
            required
          >
            <option value="">Select status</option>
            {statuses.map((st) => (
              <option key={st.id} value={String(st.id)}>
                {st.name}{Number(st.is_active) === 0 ? ' (Inactive)' : ''}
              </option>
            ))}
          </select>
          {errors.status_id && <div className="invalid-feedback">{errors.status_id}</div>}
        </div>

        <div className="col-12 col-sm-6 col-md-3">
          <label htmlFor="leadPriority" className="form-label">
            Priority
          </label>
          <select
            id="leadPriority"
            className="form-select"
            value={values.priority}
            onChange={(e) => handleChange('priority', e.target.value)}
          >
            {LEAD_PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="col-12 col-sm-6 col-md-3">
          <label htmlFor="leadSource" className="form-label">
            Source
          </label>
          <select
            id="leadSource"
            className="form-select"
            value={values.source}
            onChange={(e) => handleChange('source', e.target.value)}
          >
            <option value="">Select source</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        </div>

        <div className="col-12 col-sm-6 col-md-3">
          <label htmlFor="leadDealValue" className="form-label">
            Deal value (USD)
          </label>
          <input
            id="leadDealValue"
            type="number"
            min="0"
            step="0.01"
            className={`form-control tabular-nums ${errors.deal_value ? 'is-invalid' : ''}`}
            placeholder="10000"
            value={values.deal_value}
            onChange={(e) => handleChange('deal_value', e.target.value)}
          />
          {errors.deal_value && <div className="invalid-feedback">{errors.deal_value}</div>}
        </div>

        <div className="col-12">
          <label htmlFor="leadNotes" className="form-label">
            Background notes
          </label>
          <textarea
            id="leadNotes"
            rows={3}
            className="form-control"
            placeholder="Requirements, context, or key details"
            value={values.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
          />
        </div>
      </div>

      <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
        {onCancel && (
          <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting && (
            <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
          )}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
