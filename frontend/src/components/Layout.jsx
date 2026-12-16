import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ChangePasswordModal from './ChangePasswordModal';

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [navOpen, setNavOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const closeNav = () => setNavOpen(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-vh-100 d-flex flex-column">
      <nav className="navbar navbar-expand-lg app-navbar sticky-top">
        <div className="container-xl px-3 px-lg-4">
          <Link className="navbar-brand me-4" to="/dashboard" onClick={closeNav}>
            Lead Manager
          </Link>

          <button
            className="navbar-toggler border-0 shadow-none"
            type="button"
            aria-label="Toggle navigation"
            aria-expanded={navOpen}
            onClick={() => setNavOpen((prev) => !prev)}
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div className={`collapse navbar-collapse ${navOpen ? 'show' : ''}`}>
            <ul className="navbar-nav me-auto gap-1 mt-2 mt-lg-0">
              <li className="nav-item">
                <NavLink className="nav-link" to="/dashboard" onClick={closeNav}>
                  Dashboard
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className="nav-link" to="/leads" end onClick={closeNav}>
                  Leads
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink className="nav-link" to="/leads/new" onClick={closeNav}>
                  Add lead
                </NavLink>
              </li>
              {isAdmin && (
                <>
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/leads/import" onClick={closeNav}>
                      Import
                    </NavLink>
                  </li>
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/users" onClick={closeNav}>
                      Users
                    </NavLink>
                  </li>
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/statuses" onClick={closeNav}>
                      Statuses
                    </NavLink>
                  </li>
                </>
              )}
            </ul>

            <div className="d-flex flex-column flex-lg-row align-items-lg-center gap-2 gap-lg-3 pt-2 pt-lg-0 mt-2 mt-lg-0 border-top border-lg-0">
              <div className="small text-secondary">
                <span className="fw-medium text-dark">{user?.name}</span>
                <span className="mx-1 text-muted">·</span>
                <span>{isAdmin ? 'Admin' : 'User'}</span>
              </div>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => {
                    closeNav();
                    setPasswordModalOpen(true);
                  }}
                >
                  Password
                </button>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={handleLogout}>
                  Log out
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-grow-1 py-4">
        <div className="container-xl px-3 px-lg-4">
          <Outlet />
        </div>
      </main>

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </div>
  );
}
