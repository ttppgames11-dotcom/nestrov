import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateTime, getFollowUpBadge } from '../utils/formatters';

const SEGMENT_COLORS = {
  primary: '#2563eb',
  info: '#0284c7',
  warning: '#d97706',
  secondary: '#64748b',
  success: '#15803d',
  danger: '#dc2626',
  dark: '#334155',
};

export default function DashboardPage() {
  const { isAdmin } = useAuth();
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
      setError(extractApiError(err, 'Failed to load dashboard.').message);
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
        <div className="spinner-border spinner-border-sm text-secondary" role="status" />
        <p className="text-muted small mt-2 mb-0">Loading dashboard</p>
      </div>
    );
  }

  const totalLeads = dashboard?.total_leads ?? 0;
  const followUpCount = dashboard?.upcoming_follow_ups?.length ?? 0;
  const statusCounts = dashboard?.status_counts ?? [];

  return (
    <div>
      <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-4">
        <div>
          <h4 className="mb-1">Dashboard</h4>
          <p className="text-muted small mb-0">
            {isAdmin ? 'Organization overview' : 'My leads overview'}
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/leads?view=board" className="btn btn-outline-secondary">
            Pipeline
          </Link>
          <Link to="/leads" className="btn btn-outline-secondary">
            All leads
          </Link>
          <Link to="/leads/new" className="btn btn-primary">
            New lead
          </Link>
        </div>
      </div>

      <AlertMessage type="danger" message={error} onClose={() => setError('')} />

      {dashboard && (
        <>
          {/* Summary strip + status breakdown */}
          <div className="card mb-4">
            <div className="card-body">
              <div className="row g-4 align-items-center">
                <div className="col-6 col-md-2 border-md-end">
                  <div className="text-muted small mb-1">Total leads</div>
                  <div className="fs-3 fw-semibold tabular-nums lh-1">{totalLeads}</div>
                </div>
                <div className="col-6 col-md-2 border-md-end">
                  <div className="text-muted small mb-1">Follow-ups</div>
                  <div className="fs-3 fw-semibold tabular-nums lh-1">{followUpCount}</div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small text-secondary fw-medium">Leads by status</span>
                    <span className="small text-muted tabular-nums">
                      {statusCounts.length} {statusCounts.length === 1 ? 'status' : 'statuses'}
                    </span>
                  </div>

                  <div className="pipeline-bar mb-3" role="img" aria-label="Leads distribution by status">
                    {totalLeads > 0 &&
                      statusCounts
                        .filter((st) => st.count > 0)
                        .map((st) => (
                          <div
                            key={st.status_id}
                            className="pipeline-segment"
                            style={{
                              width: `${(st.count / totalLeads) * 100}%`,
                              backgroundColor: SEGMENT_COLORS[st.color] || SEGMENT_COLORS.secondary,
                            }}
                            title={`${st.status_name}: ${st.count}`}
                          />
                        ))}
                  </div>

                  <div className="d-flex flex-wrap gap-3">
                    {statusCounts.map((st) => (
                      <Link
                        key={st.status_id}
                        to={`/leads?status_id=${st.status_id}`}
                        className="text-decoration-none d-inline-flex align-items-center gap-2 text-dark small"
                      >
                        <StatusBadge name={st.status_name} color={st.color} isActive={st.is_active} />
                        <span className="fw-semibold tabular-nums">{st.count}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-12 col-lg-5">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <span>Upcoming follow-ups</span>
                  <span className="small text-muted tabular-nums">{followUpCount}</span>
                </div>
                <div className="card-body p-0">
                  {followUpCount === 0 ? (
                    <div className="text-center py-5 px-3 text-muted small">
                      No upcoming follow-ups scheduled.
                    </div>
                  ) : (
                    <div className="list-group list-group-flush">
                      {dashboard.upcoming_follow_ups.map((item) => {
                        const dateBadge = getFollowUpBadge(item.next_interaction_date);
                        return (
                          <Link
                            key={item.id}
                            to={`/leads/${item.lead_id}`}
                            className="list-group-item list-group-item-action px-3 py-3"
                          >
                            <div className="d-flex justify-content-between align-items-start gap-2">
                              <div className="min-w-0">
                                <div className="fw-medium text-dark">{item.lead_name}</div>
                                <div className="small text-muted tabular-nums">
                                  {item.country_code} {item.phone}
                                  {isAdmin && item.owner_name ? ` · ${item.owner_name}` : ''}
                                </div>
                                <div className="small text-secondary mt-1 text-truncate">
                                  {item.message}
                                </div>
                              </div>
                              <div className="text-end flex-shrink-0">
                                <div className="small fw-medium tabular-nums text-dark">
                                  {formatDate(item.next_interaction_date)}
                                </div>
                                {dateBadge && (
                                  <span className={`small ${dateBadge.variant === 'danger' ? 'text-danger fw-medium' : 'text-muted'}`}>
                                    {dateBadge.label}
                                  </span>
                                )}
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

            <div className="col-12 col-lg-7">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <span>Recent leads</span>
                  <Link to="/leads" className="small text-decoration-none">
                    View all
                  </Link>
                </div>
                <div className="card-body p-0">
                  {!dashboard.recent_leads || dashboard.recent_leads.length === 0 ? (
                    <div className="text-center py-5 px-3">
                      <p className="text-muted small mb-2">No leads recorded yet.</p>
                      <Link to="/leads/new" className="btn btn-sm btn-primary">
                        Add lead
                      </Link>
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0">
                        <thead>
                          <tr>
                            <th>Lead</th>
                            <th>Status</th>
                            {isAdmin && <th>Created by</th>}
                            <th>Updated</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashboard.recent_leads.map((lead) => (
                            <tr key={lead.id}>
                              <td>
                                <Link to={`/leads/${lead.id}`} className="fw-medium text-decoration-none">
                                  {lead.name}
                                </Link>
                                <div className="small text-muted tabular-nums">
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
                              {isAdmin && <td className="small text-secondary">{lead.creator_name}</td>}
                              <td className="small text-muted tabular-nums">{formatDateTime(lead.updated_at)}</td>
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
