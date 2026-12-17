import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import ChangePasswordModal from './ChangePasswordModal';
import { NavIcon } from './NavIcons';
import StatusBadge from './StatusBadge';

const ROUTE_TITLES = [
  { match: '/dashboard', label: 'Dashboard' },
  { match: '/follow-ups', label: 'Follow-ups' },
  { match: '/leads/import', label: 'Import leads' },
  { match: '/leads/new', label: 'New lead' },
  { match: '/leads', label: 'Leads' },
  { match: '/users', label: 'Users' },
  { match: '/statuses', label: 'Statuses' },
];

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const searchInputRef = useRef(null);
  const searchBoxRef = useRef(null);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  // Global quick search state
  const [quickQuery, setQuickQuery] = useState('');
  const [quickResults, setQuickResults] = useState([]);
  const [quickSearching, setQuickSearching] = useState(false);
  const [quickDropdownOpen, setQuickDropdownOpen] = useState(false);

  const currentTitle =
    ROUTE_TITLES.find((item) => location.pathname.startsWith(item.match))?.label || 'Workspace';

  // Ctrl+K / Cmd+K shortcut to focus global search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setQuickDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close quick search popover on outside click
  useEffect(() => {
    const onClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setQuickDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  // Debounced live search
  useEffect(() => {
    const term = quickQuery.trim();
    if (term.length < 2) {
      setQuickResults([]);
      setQuickSearching(false);
      return undefined;
    }

    let active = true;
    setQuickSearching(true);

    const timer = setTimeout(async () => {
      try {
        const res = await axiosClient.get('/leads', {
          params: { search: term, per_page: 6, page: 1 },
        });
        if (active) {
          setQuickResults(res.data?.data?.leads || []);
          setQuickDropdownOpen(true);
        }
      } catch {
        if (active) setQuickResults([]);
      } finally {
        if (active) setQuickSearching(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [quickQuery]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderRailContent = (onItemClick, isMobileDrawer = false) => (
    <div className="d-flex flex-column h-100">
      <div className="crm-brand">
        <Link
          to="/dashboard"
          className="d-flex align-items-center gap-2 text-decoration-none text-dark min-w-0"
          onClick={onItemClick}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" fill="#1e40af" />
            <path d="M7 8.5h10M7 12h10M7 15.5h6" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="text-truncate">Sales CRM</span>
        </Link>
        {isMobileDrawer && (
          <button
            type="button"
            className="btn-close"
            aria-label="Close navigation"
            onClick={onItemClick}
          />
        )}
      </div>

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
          <NavLink to="/follow-ups" className="crm-nav-link" onClick={onItemClick}>
            <span className="crm-nav-icon"><NavIcon name="followups" /></span>
            <span>Follow-ups</span>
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
                <span>Import data</span>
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

      <div className="crm-user-footer">
        <div className="d-flex align-items-center gap-2 mb-2">
          <span className="crm-avatar" aria-hidden="true">
            {getInitials(user?.name)}
          </span>
          <div className="min-w-0">
            <div className="fw-semibold text-dark small text-truncate">{user?.name}</div>
            <div className="text-muted text-truncate" style={{ fontSize: '12px' }}>
              {isAdmin ? 'Administrator' : 'Sales user'}
            </div>
          </div>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm flex-fill"
            onClick={() => {
              if (onItemClick) onItemClick();
              setPasswordModalOpen(true);
            }}
          >
            Password
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm flex-fill"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="crm-shell d-flex flex-column flex-lg-row">
      <aside className="crm-rail crm-rail-desktop d-none d-lg-block">
        {renderRailContent(undefined, false)}
      </aside>

      {mobileOpen && (
        <>
          <div className="offcanvas-backdrop fade show d-lg-none" onClick={() => setMobileOpen(false)} />
          <div
            className="offcanvas offcanvas-start show crm-rail d-lg-none"
            tabIndex="-1"
            style={{ visibility: 'visible' }}
          >
            {renderRailContent(() => setMobileOpen(false), true)}
          </div>
        </>
      )}

      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header className="crm-topbar sticky-top px-3 px-lg-4 d-flex align-items-center justify-content-between gap-2 gap-sm-3">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              Menu
            </button>
            <span className="fw-medium text-secondary small text-truncate d-none d-sm-inline">
              {currentTitle}
            </span>
          </div>

          {/* Global Quick Search */}
          <div ref={searchBoxRef} className="crm-search-wrap">
            <span className="crm-search-icon" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              ref={searchInputRef}
              type="text"
              className="form-control form-control-sm crm-search-input"
              placeholder="Jump to lead..."
              value={quickQuery}
              onFocus={() => {
                if (quickQuery.trim().length >= 2) setQuickDropdownOpen(true);
              }}
              onChange={(e) => setQuickQuery(e.target.value)}
            />
            {quickQuery ? (
              <button
                type="button"
                className="btn btn-link btn-sm text-decoration-none text-muted position-absolute top-50 end-0 translate-middle-y pe-2"
                onClick={() => {
                  setQuickQuery('');
                  setQuickResults([]);
                  setQuickDropdownOpen(false);
                }}
              >
                Clear
              </button>
            ) : (
              <span className="crm-kbd-hint d-none d-md-inline-block">Ctrl+K</span>
            )}

            {quickDropdownOpen && quickQuery.trim().length >= 2 && (
              <div className="quick-search-popover shadow-sm">
                {quickSearching ? (
                  <div className="p-3 small text-muted text-center">Searching...</div>
                ) : quickResults.length === 0 ? (
                  <div className="p-3 small text-muted text-center">No matching leads</div>
                ) : (
                  <div className="list-group list-group-flush">
                    {quickResults.map((item) => (
                      <Link
                        key={item.id}
                        to={`/leads/${item.id}`}
                        className="list-group-item list-group-item-action py-2 px-3"
                        onClick={() => {
                          setQuickDropdownOpen(false);
                          setQuickQuery('');
                        }}
                      >
                        <div className="d-flex justify-content-between align-items-center gap-2">
                          <div className="min-w-0">
                            <div className="fw-medium text-dark small text-truncate">{item.name}</div>
                            <div className="text-muted tabular-nums text-truncate" style={{ fontSize: '12px' }}>
                              {item.company ? `${item.company} · ` : ''}{item.country_code} {item.phone}
                            </div>
                          </div>
                          <StatusBadge name={item.status_name} color={item.status_color} />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            <Link to="/leads/new" className="btn btn-primary btn-sm d-none d-sm-inline-flex">
              New lead
            </Link>
          </div>
        </header>

        <main className="crm-main">
          <div className="crm-container">
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </div>
  );
}
