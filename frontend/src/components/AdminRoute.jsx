import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AdminRoute() {
  const { isAdmin } = useAuth();

  if (!isAdmin) {
    return (
      <div className="card border-0 shadow-sm mt-4">
        <div className="card-body text-center py-5">
          <i className="bi bi-shield-lock text-danger fs-1 d-block mb-3" />
          <h4 className="fw-bold">403 — Access Denied</h4>
          <p className="text-muted mb-4">
            This section is restricted to Administrators only. Your current role does not have permission to view it.
          </p>
          <Link to="/dashboard" className="btn btn-primary">
            <i className="bi bi-arrow-left me-1" />
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
