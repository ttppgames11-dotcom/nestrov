import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AdminRoute() {
  const { isAdmin } = useAuth();

  if (!isAdmin) {
    return (
      <div className="card mt-3">
        <div className="card-body py-5 text-center">
          <h5 className="mb-2">Access restricted</h5>
          <p className="text-muted mb-3">
            Administrator permissions are required to view this page.
          </p>
          <Link to="/dashboard" className="btn btn-primary btn-sm">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
