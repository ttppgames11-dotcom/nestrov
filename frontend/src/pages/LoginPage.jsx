import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const fromPath = location.state?.from?.pathname || '/dashboard';

  const fillDemoAccount = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password@123');
    setFieldErrors({});
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setErrorMsg('');

    try {
      await login(trimmedEmail, password);
      navigate(fromPath, { replace: true });
    } catch (err) {
      const parsed = extractApiError(err, 'Invalid email or password.');
      setFieldErrors(parsed.errors);
      setErrorMsg(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-hero">
      <div className="login-backdrop" aria-hidden="true" />
      <div className="login-scrim" aria-hidden="true" />

      <div className="login-content container-xxl px-3 px-sm-4 px-lg-5 py-4">
        {/* Top Brand Bar */}
        <header className="d-flex align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="6" fill="#162447" stroke="rgba(230,201,142,0.7)" />
              <path d="M7 8.5h10M7 12h10M7 15.5h6" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <div>
              <div className="fw-semibold text-white lh-sm" style={{ fontSize: '15px' }}>
                Sales CRM
              </div>
              <div style={{ fontSize: '11.5px', color: 'rgba(248, 247, 244, 0.7)' }}>
                Private Client &amp; Estate Advisory
              </div>
            </div>
          </div>

          <span
            className="d-none d-sm-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill"
            style={{
              fontSize: '12px',
              backgroundColor: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.16)',
              color: 'rgba(248,247,244,0.85)',
            }}
          >
            Twilight Residence Collection
          </span>
        </header>

        {/* Main Editorial Split */}
        <div className="row flex-grow-1 align-items-center justify-content-between g-4 py-4 py-lg-5 my-auto">
          <div className="col-12 col-lg-6 col-xl-7 text-white pe-lg-5">
            <div className="login-kicker mb-3">
              <span className="login-pillar-dot" aria-hidden="true" />
              <span>Lead Management &amp; Deal Pipeline</span>
            </div>

            <h1 className="login-display-title display-5 mb-3" style={{ maxWidth: '580px' }}>
              Curate every client relationship from first inquiry to closing.
            </h1>

            <p
              className="mb-4 d-none d-sm-block"
              style={{ maxWidth: '500px', fontSize: '15.5px', color: 'rgba(248, 247, 244, 0.82)', lineHeight: 1.65 }}
            >
              Built for residential advisory and sales teams to qualify inquiries, protect client ownership,
              and stay ahead of every scheduled follow-up.
            </p>

            <div className="d-none d-md-flex flex-wrap gap-2">
              <span className="login-pillar">
                <span className="login-pillar-dot" aria-hidden="true" />
                Role-scoped access
              </span>
              <span className="login-pillar">
                <span className="login-pillar-dot" aria-hidden="true" />
                Stage pipeline board
              </span>
              <span className="login-pillar">
                <span className="login-pillar-dot" aria-hidden="true" />
                Follow-up cadence
              </span>
            </div>
          </div>

          <div className="col-12 col-lg-6 col-xl-5 d-flex justify-content-center justify-content-lg-end">
            <div className="login-glass-card p-4 p-sm-5">
              <div className="mb-4">
                <div className="text-uppercase fw-semibold mb-1" style={{ fontSize: '11px', letterSpacing: '0.1em', color: '#8a6d3b' }}>
                  Workspace Sign In
                </div>
                <h2 className="h4 mb-1">Welcome back</h2>
                <p className="text-muted small mb-0">Enter your credentials to access your pipeline.</p>
              </div>

              <AlertMessage
                type="danger"
                message={errorMsg}
                onClose={() => setErrorMsg('')}
              />

              <form onSubmit={handleSubmit} noValidate>
                <div className="mb-3">
                  <label htmlFor="loginEmail" className="form-label">
                    Email address
                  </label>
                  <input
                    id="loginEmail"
                    type="email"
                    className={`form-control ${fieldErrors.email ? 'is-invalid' : ''}`}
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                    }}
                    autoComplete="email"
                    required
                  />
                  {fieldErrors.email && <div className="invalid-feedback">{fieldErrors.email}</div>}
                </div>

                <div className="mb-4">
                  <label htmlFor="loginPassword" className="form-label">
                    Password
                  </label>
                  <div className="input-group has-validation">
                    <input
                      id="loginPassword"
                      type={showPassword ? 'text' : 'password'}
                      className={`form-control ${fieldErrors.password ? 'is-invalid' : ''}`}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                      }}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                    {fieldErrors.password && <div className="invalid-feedback">{fieldErrors.password}</div>}
                  </div>
                </div>

                <button type="submit" className="btn login-submit-btn w-100" disabled={submitting}>
                  {submitting && (
                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                  )}
                  Sign in to workspace
                </button>
              </form>

              <div className="mt-4 pt-3 border-top" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                  <span className="small text-muted">Sample access:</span>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="login-demo-btn"
                      onClick={() => fillDemoAccount('admin@example.com')}
                    >
                      Admin
                    </button>
                    <button
                      type="button"
                      className="login-demo-btn"
                      onClick={() => fillDemoAccount('alice@example.com')}
                    >
                      Alice (User)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
