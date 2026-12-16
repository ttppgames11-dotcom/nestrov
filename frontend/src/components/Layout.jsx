import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ChangePasswordModal from './ChangePasswordModal';

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navContent = (onItemClick) => (
    <div className="d-flex flex-column h-100 p-3">
      <div className="d-flex align-items-center gap-2 px-2 pb-3 mb-2 border-bottom border-secondary border-opacity-25">
        <div
          className="bg-primary text-white rounded-3 d-flex align-items-center justify-content-center"
          style={{ width: 38, height: 38 }}
        >
          <i className="bi bi-funnel-fill fs-5" />
        </div>
        <div>
          <div className="fw-bold text-white lh-sm">LeadFlow</div>
          <small className="text-secondary" style={{ fontSize: '0.72rem' }}>
            Lead Management
          </small>
        </div>
      </div>

      <div className="sidebar-section-title">Workspace</div>
      <nav className="nav flex-column gap-1">
        <NavLink to="/dashboard" className="nav-link d-flex align-items-center gap-2" onClick={onItemClick}>
          <i className="bi bi-speedometer2" />
          <span>Dashboard</span>
        </NavLink>
        <NavLink to="/leads" end className="nav-link d-flex align-items-center gap-2" onClick={onItemClick}>
          <i className="bi bi-people" />
          <span>{isAdmin ? 'All Leads' : 'My Leads'}</span>
        </NavLink>
        <NavLink to="/leads/new" className="nav-link d-flex align-items-center gap-2" onClick={onItemClick}>
          <i className="bi bi-person-plus" />
          <span>Add Lead</span>
        </NavLink>
      </nav>

      {isAdmin && (
        <>
          <div className="sidebar-section-title">Administration</div>
          <nav className="nav flex-column gap-1">
            <NavLink to="/leads/import" className="nav-link d-flex align-items-center gap-2" onClick={onItemClick}>
              <i className="bi bi-file-earmark-arrow-up" />
              <span>Import Leads (CSV)</span>
            </NavLink>
            <NavLink to="/users" className="nav-link d-flex align-items-center gap-2" onClick={onItemClick}>
              <i className="bi bi-person-gear" />
              <span>User Management</span>
            </NavLink>
            <NavLink to="/statuses" className="nav-link d-flex align-items-center gap-2" onClick={onItemClick}>
              <i className="bi bi-tags" />
              <span>Status Management</span>
            </NavLink>
          </nav>
        </>
      )}

      <div className="mt-auto pt-3 border-top border-secondary border-opacity-25">
        <div className="px-2 py-2 rounded-3 bg-white bg-opacity-10">
          <div className="d-flex align-items-center justify-content-between mb-1">
            <span className="fw-semibold text-white small text-truncate">{user?.name}</span>
            <span className={`badge ${isAdmin ? 'text-bg-warning text-dark' : 'text-bg-info text-dark'}`}>
              {isAdmin ? 'Admin' : 'User'}
            </span>
          </div>
          <div className="text-secondary small text-truncate">{user?.email}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-shell d-flex flex-column flex-lg-row">
      {/* Desktop Sidebar */}
      <aside className="app-sidebar d-none d-lg-block">
        {navContent(undefined)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            className="offcanvas-backdrop fade show d-lg-none"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            className="offcanvas offcanvas-start show app-sidebar d-lg-none"
            tabIndex="-1"
            style={{ visibility: 'visible' }}
          >
            <div className="d-flex justify-content-end p-2">
              <button
                type="button"
                className="btn-close btn-close-white"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
              />
            </div>
            {navContent(() => setMobileMenuOpen(false))}
          </div>
        </>
      )}

      {/* Main Content Area */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header className="bg-white border-bottom sticky-top px-3 px-lg-4 py-2 d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Toggle navigation"
            >
              <i className="bi bi-list fs-5" />
            </button>
            <span className="fw-semibold text-secondary d-none d-sm-inline">
              Lead Management System
            </span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <span className={`badge ${isAdmin ? 'text-bg-warning text-dark' : 'text-bg-primary'} d-none d-md-inline`}>
              {isAdmin ? 'Administrator' : 'Sales User'}
            </span>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setPasswordModalOpen(true)}
              title="Change Password"
            >
              <i className="bi bi-key me-1" />
              <span className="d-none d-sm-inline">Password</span>
            </button>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={handleLogout}>
              <i className="bi bi-box-arrow-right me-1" />
              Logout
            </button>
          </div>
        </header>

        <main className="flex-grow-1 p-3 p-lg-4">
          <div className="container-fluid px-0" style={{ maxWidth: '1320px' }}>
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </div>
  );
}
