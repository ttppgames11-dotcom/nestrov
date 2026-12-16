import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateTime, getFollowUpBadge } from '../utils/formatters';

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/dashboard');
      setDashboard(res.data?.data || null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load dashboard summary.').message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status" />
        <p className="text-muted small mt-2">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Welcome back, {user?.name}</h3>
          <p className="text-muted mb-0 small">
            {isAdmin
              ? 'Viewing organization-wide pipeline metrics across all users.'
              : 'Viewing metrics for leads created by your account.'}
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/leads/new" className="btn btn-primary">
            <i className="bi bi-plus-lg me-1" />
            Add Lead
          </Link>
          <Link to="/leads" className="btn btn-outline-secondary">
            <i className="bi bi-list-ul me-1" />
            View Leads
          </Link>
        </div>
      </div>

      <AlertMessage type="danger" message={error} onClose={() => setError('')} />

      {dashboard && (
        <>
          {/* Summary KPI Cards */}
          <div className="row g-3 mb-4">
            <div className="col-12 col-sm-6 col-xl-3">
              <Link to="/leads" className="text-decoration-none">
                <div className="card kpi-card kpi-card-clickable shadow-sm h-100 bg-primary text-white">
                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <div className="small text-white-50 fw-semibold text-uppercase">
                          {isAdmin ? 'Total Leads' : 'My Total Leads'}
                        </div>
                        <div className="display-6 fw-bold mt-1">{dashboard.total_leads}</div>
                      </div>
                      <div className="bg-white bg-opacity-25 rounded-3 p-2">
                        <i className="bi bi-people-fill fs-4" />
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            </div>

            <div className="col-12 col-sm-6 col-xl-3">
              <div className="card kpi-card shadow-sm h-100">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start">
                    <div>
                      <div className="small text-muted fw-semibold text-uppercase">Upcoming Follow-ups</div>
                      <div className="display-6 fw-bold mt-1 text-dark">
                        {dashboard.upcoming_follow_ups?.length || 0}
                      </div>
                    </div>
                    <div className="bg-info bg-opacity-10 text-info rounded-3 p-2">
                      <i className="bi bi-calendar-event fs-4" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {dashboard.status_counts?.slice(0, 6).map((st) => (
              <div key={st.status_id} className="col-6 col-md-4 col-xl-3">
                <Link to={`/leads?status_id=${st.status_id}`} className="text-decoration-none">
                  <div className="card kpi-card kpi-card-clickable shadow-sm h-100">
                    <div className="card-body">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <StatusBadge name={st.status_name} color={st.color} isActive={st.is_active} />
                        <i className="bi bi-arrow-right text-muted small" />
                      </div>
                      <div className="fs-3 fw-bold text-dark">{st.count}</div>
                      <div className="small text-muted">
                        {dashboard.total_leads > 0
                          ? `${Math.round((st.count / dashboard.total_leads) * 100)}% of total`
                          : '0% of total'}
                      </div>
                    </div>
                  </div>
                </Link>
              </div>
            ))}
          </div>

          {/* All Status Counts Breakdown if more than 6 statuses */}
          {dashboard.status_counts?.length > 6 && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-semibold">
                <i className="bi bi-tags me-2 text-primary" />
                Complete Status Breakdown
              </div>
              <div className="card-body d-flex flex-wrap gap-3">
                {dashboard.status_counts.map((st) => (
                  <Link
                    key={st.status_id}
                    to={`/leads?status_id=${st.status_id}`}
                    className="text-decoration-none border rounded-3 px-3 py-2 d-flex align-items-center gap-2 bg-light"
                  >
                    <StatusBadge name={st.status_name} color={st.color} isActive={st.is_active} />
                    <span className="fw-bold text-dark">{st.count}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Upcoming Follow-ups & Recent Leads */}
          <div className="row g-4">
            <div className="col-12 col-xl-6">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                  <h6 className="mb-0 fw-bold">
                    <i className="bi bi-calendar2-check me-2 text-primary" />
                    Upcoming Follow-ups
                  </h6>
                  <span className="badge text-bg-light text-secondary">
                    {dashboard.upcoming_follow_ups?.length || 0} scheduled
                  </span>
                </div>
                <div className="card-body p-0">
                  {!dashboard.upcoming_follow_ups || dashboard.upcoming_follow_ups.length === 0 ? (
                    <div className="text-center py-5 px-3 text-muted">
                      <i className="bi bi-calendar-x fs-2 d-block mb-2" />
                      <p className="mb-0 small">No upcoming follow-ups scheduled.</p>
                    </div>
                  ) : (
                    <div className="list-group list-group-flush">
                      {dashboard.upcoming_follow_ups.map((item) => {
                        const dateBadge = getFollowUpBadge(item.next_interaction_date);
                        return (
                          <Link
                            key={item.id}
                            to={`/leads/${item.lead_id}`}
                            className="list-group-item list-group-item-action py-3"
                          >
                            <div className="d-flex justify-content-between align-items-start gap-2">
                              <div>
                                <div className="fw-semibold text-dark">{item.lead_name}</div>
                                <div className="small text-muted">
                                  {item.country_code} {item.phone}
                                  {isAdmin && item.owner_name ? ` • Owner: ${item.owner_name}` : ''}
                                </div>
                                <div className="small text-secondary mt-1 text-truncate" style={{ maxWidth: '380px' }}>
                                  {item.message}
                                </div>
                              </div>
                              <div className="text-end flex-shrink-0">
                                {dateBadge && (
                                  <span className={`badge text-bg-${dateBadge.variant} mb-1 d-block`}>
                                    {dateBadge.label}
                                  </span>
                                )}
                                <small className="text-muted fw-medium">
                                  {formatDate(item.next_interaction_date)}
                                </small>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="col-12 col-xl-6">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                  <h6 className="mb-0 fw-bold">
                    <i className="bi bi-clock-history me-2 text-primary" />
                    Recently Added / Updated Leads
                  </h6>
                  <Link to="/leads" className="btn btn-sm btn-link text-decoration-none p-0">
                    View all
                  </Link>
                </div>
                <div className="card-body p-0">
                  {!dashboard.recent_leads || dashboard.recent_leads.length === 0 ? (
                    <div className="text-center py-5 px-3 text-muted">
                      <i className="bi bi-inbox fs-2 d-block mb-2" />
                      <p className="mb-2 small">No leads yet.</p>
                      <Link to="/leads/new" className="btn btn-sm btn-primary">
                        Create your first lead
                      </Link>
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Lead</th>
                            <th>Status</th>
                            {isAdmin && <th>Creator</th>}
                            <th>Updated</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashboard.recent_leads.map((lead) => (
                            <tr key={lead.id}>
                              <td>
                                <Link to={`/leads/${lead.id}`} className="fw-semibold text-decoration-none">
                                  {lead.name}
                                </Link>
                                <div className="small text-muted">
                                  {lead.country_code} {lead.phone}
                                </div>
                              </td>
                              <td>
                                <StatusBadge
                                  name={lead.status_name}
                                  color={lead.status_color}
                                  isActive={lead.status_is_active}
                                />
                              </td>
                              {isAdmin && <td className="small text-muted">{lead.creator_name}</td>}
                              <td className="small text-muted">{formatDateTime(lead.updated_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
