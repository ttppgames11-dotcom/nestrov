import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ChangePasswordModal from './ChangePasswordModal';
import { NavIcon } from './NavIcons';

const ROUTE_TITLES = [
  { match: '/dashboard', label: 'Dashboard' },
  { match: '/leads/import', label: 'Import CSV' },
  { match: '/leads/new', label: 'New lead' },
  { match: '/leads', label: 'Leads' },
  { match: '/users', label: 'Users' },
  { match: '/statuses', label: 'Statuses' },
];

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const currentTitle =
    ROUTE_TITLES.find((item) => location.pathname.startsWith(item.match))?.label || 'Workspace';

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderRailContent = (onItemClick) => (
    <div className="d-flex flex-column h-100">
      <Link to="/dashboard" className="crm-brand" onClick={onItemClick}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#1e40af" />
          <path d="M7 8.5h10M7 12h10M7 15.5h6" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span>Sales CRM</span>
      </Link>

      <div className="flex-grow-1 overflow-auto pb-3">
        <div className="crm-rail-section">Workspace</div>
        <nav className="crm-rail-nav">
          <NavLink to="/dashboard" className="crm-nav-link" onClick={onItemClick}>
            <span className="crm-nav-icon"><NavIcon name="dashboard" /></span>
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/leads" end className="crm-nav-link" onClick={onItemClick}>
            <span className="crm-nav-icon"><NavIcon name="leads" /></span>
            <span>{isAdmin ? 'All leads' : 'My leads'}</span>
          </NavLink>
          <NavLink to="/leads/new" className="crm-nav-link" onClick={onItemClick}>
            <span className="crm-nav-icon"><NavIcon name="new" /></span>
            <span>New lead</span>
          </NavLink>
        </nav>

        {isAdmin && (
          <>
            <div className="crm-rail-section">Administration</div>
            <nav className="crm-rail-nav">
              <NavLink to="/leads/import" className="crm-nav-link" onClick={onItemClick}>
                <span className="crm-nav-icon"><NavIcon name="import" /></span>
                <span>Import CSV</span>
              </NavLink>
              <NavLink to="/users" className="crm-nav-link" onClick={onItemClick}>
                <span className="crm-nav-icon"><NavIcon name="users" /></span>
                <span>Users</span>
              </NavLink>
              <NavLink to="/statuses" className="crm-nav-link" onClick={onItemClick}>
                <span className="crm-nav-icon"><NavIcon name="statuses" /></span>
                <span>Statuses</span>
              </NavLink>
            </nav>
          </>
        )}
      </div>

      <div className="p-3 border-top" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="fw-medium text-dark small text-truncate">{user?.name}</div>
        <div className="text-muted small text-truncate">
          {isAdmin ? 'Admin' : 'Sales user'} · {user?.email}
        </div>
      </div>
    </div>
  );

  return (
    <div className="crm-shell d-flex flex-column flex-lg-row">
      {/* Desktop Left Rail */}
      <aside className="crm-rail d-none d-lg-block">
        {renderRailContent(undefined)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <div className="offcanvas-backdrop fade show d-lg-none" onClick={() => setMobileOpen(false)} />
          <div
            className="offcanvas offcanvas-start show crm-rail d-lg-none"
            tabIndex="-1"
            style={{ visibility: 'visible' }}
          >
            <div className="d-flex justify-content-end p-2 border-bottom" style={{ borderColor: 'var(--border-hairline)' }}>
              <button
                type="button"
                className="btn-close"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
              />
            </div>
            {renderRailContent(() => setMobileOpen(false))}
          </div>
        </>
      )}

      {/* Workspace Main Area */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header className="crm-topbar sticky-top px-3 px-lg-4 d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              Menu
            </button>
            <span className="fw-medium text-secondary small">{currentTitle}</span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Link to="/leads/new" className="btn btn-primary btn-sm d-none d-sm-inline-block">
              New lead
            </Link>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setPasswordModalOpen(true)}
            >
              Password
            </button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </header>

        <main className="flex-grow-1 p-3 p-lg-4">
          <div className="container-fluid px-0" style={{ maxWidth: '1360px' }}>
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </div>
  );
}
