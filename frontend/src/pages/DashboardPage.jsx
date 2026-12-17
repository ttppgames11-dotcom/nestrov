import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import ActivityTrendChart from '../components/ActivityTrendChart';
import ActivityTypeBadge from '../components/ActivityTypeBadge';
import AlertMessage from '../components/AlertMessage';
import PriorityTag from '../components/PriorityTag';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, formatDateTime, getFollowUpBadge } from '../utils/formatters';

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
  const totalValue = dashboard?.total_pipeline_value ?? 0;
  const wonValue = dashboard?.won_value ?? 0;
  const conversionRate = dashboard?.conversion_rate ?? 0;
  const convertedCount = dashboard?.converted_count ?? 0;
  const followUpSummary = dashboard?.follow_up_summary ?? { overdue: 0, today: 0, upcoming: 0, all: 0 };
  const statusCounts = dashboard?.status_counts ?? [];
  const sourceCounts = dashboard?.source_counts ?? [];
  const priorityCounts = dashboard?.priority_counts ?? [];
  const dailyTrend = dashboard?.daily_trend ?? [];
  const recentActivities = dashboard?.recent_activities ?? [];

  return (
    <div>
      <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-4">
        <div>
          <h4 className="mb-1">Dashboard</h4>
          <p className="text-muted small mb-0">
            {isAdmin ? 'Organization pipeline & activity overview' : 'Personal pipeline & follow-up overview'}
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/follow-ups" className="btn btn-outline-secondary">
            Follow-ups ({followUpSummary.all})
          </Link>
          <Link to="/leads?view=board" className="btn btn-outline-secondary">
            Pipeline board
          </Link>
          <Link to="/leads/new" className="btn btn-primary">
            New lead
          </Link>
        </div>
      </div>

      <AlertMessage type="danger" message={error} onClose={() => setError('')} />

      {dashboard && (
        <>
          {/* Top 4 KPI Summary Strip */}
          <div className="row g-3 mb-4">
            <div className="col-6 col-lg-3">
              <div className="card h-100">
                <div className="card-body">
                  <div className="text-muted small mb-1">Total leads</div>
                  <div className="fs-3 fw-semibold tabular-nums lh-sm">{totalLeads}</div>
                  <div className="small text-muted mt-1 tabular-nums">
                    {dashboard.high_priority_count ?? 0} high priority
                  </div>
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="card h-100">
                <div className="card-body">
                  <div className="text-muted small mb-1">Pipeline value</div>
                  <div className="fs-3 fw-semibold tabular-nums lh-sm">{formatCurrency(totalValue, '$0')}</div>
                  <div className="small text-muted mt-1 tabular-nums">
                    {formatCurrency(wonValue, '$0')} converted
                  </div>
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <div className="card h-100">
                <div className="card-body">
                  <div className="text-muted small mb-1">Conversion rate</div>
                  <div className="fs-3 fw-semibold tabular-nums lh-sm">{conversionRate}%</div>
                  <div className="small text-muted mt-1 tabular-nums">
                    {convertedCount} of {totalLeads} leads
                  </div>
                </div>
              </div>
            </div>

            <div className="col-6 col-lg-3">
              <Link to="/follow-ups" className="text-decoration-none d-block h-100">
                <div className="card card-interactive h-100">
                  <div className="card-body">
                    <div className="text-muted small mb-1">Scheduled follow-ups</div>
                    <div className="fs-3 fw-semibold tabular-nums lh-sm text-dark">{followUpSummary.all}</div>
                    <div className="small mt-1 tabular-nums">
                      {followUpSummary.overdue > 0 ? (
                        <span className="text-danger fw-medium">
                          {followUpSummary.overdue} overdue · {followUpSummary.today} today
                        </span>
                      ) : (
                        <span className="text-muted">
                          {followUpSummary.today} today · {followUpSummary.upcoming} upcoming
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          </div>

          {/* 14-day Trend Chart + Stage Pipeline Breakdown */}
          <div className="row g-3 mb-4">
            <div className="col-12 col-xl-7">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <span>Activity &amp; lead velocity</span>
                  <span className="small text-muted">14 days</span>
                </div>
                <div className="card-body">
                  <ActivityTrendChart data={dailyTrend} />
                </div>
              </div>
            </div>

            <div className="col-12 col-xl-5">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <span>Pipeline by stage</span>
                  <Link to="/leads?view=board" className="small text-decoration-none">
                    Open board
                  </Link>
                </div>
                <div className="card-body">
                  <div className="pipeline-bar mb-3" role="img" aria-label="Pipeline distribution">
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

                  <div className="d-flex flex-column">
                    {statusCounts.map((st) => (
                      <Link
                        key={st.status_id}
                        to={`/leads?status_id=${st.status_id}`}
                        className="d-flex justify-content-between align-items-center text-decoration-none py-2 border-bottom text-dark list-row-clean list-row-hover"
                      >
                        <StatusBadge name={st.status_name} color={st.color} isActive={st.is_active} />
                        <div className="small tabular-nums">
                          <span className="fw-semibold">{st.count}</span>
                          {st.deal_value > 0 && (
                            <span className="text-muted ms-2">{formatCurrency(st.deal_value)}</span>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sources, Priority Mix & Scheduled Follow-ups */}
          <div className="row g-3 mb-4">
            <div className="col-12 col-lg-4">
              <div className="card h-100">
                <div className="card-header">Priority &amp; lead sources</div>
                <div className="card-body">
                  <div className="small fw-medium text-secondary mb-2">By priority</div>
                  <div className="d-flex flex-column gap-1 mb-3">
                    {priorityCounts.map((pr) => (
                      <Link
                        key={pr.priority}
                        to={`/leads?priority=${pr.priority}`}
                        className="d-flex justify-content-between align-items-center text-decoration-none text-dark py-1 list-row-hover"
                      >
                        <PriorityTag priority={pr.priority} />
                        <span className="small tabular-nums">
                          <strong>{pr.count}</strong>
                          {pr.deal_value > 0 && (
                            <span className="text-muted ms-2">{formatCurrency(pr.deal_value)}</span>
                          )}
                        </span>
                      </Link>
                    ))}
                  </div>

                  <div className="small fw-medium text-secondary mb-2 pt-3 border-top">By source</div>
                  {sourceCounts.length === 0 ? (
                    <div className="small text-muted">No leads recorded.</div>
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      {sourceCounts.map((src) => (
                        <div key={src.source} className="d-flex justify-content-between align-items-center small">
                          <span className="text-dark">{src.source}</span>
                          <span className="tabular-nums text-muted">
                            <strong className="text-dark">{src.count}</strong>
                            {src.deal_value > 0 && ` · ${formatCurrency(src.deal_value)}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-4">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <span>Upcoming follow-ups</span>
                  <Link to="/follow-ups" className="small text-decoration-none">
                    View queue
                  </Link>
                </div>
                <div className="card-body p-0 crm-scroll-list">
                  {!dashboard.upcoming_follow_ups || dashboard.upcoming_follow_ups.length === 0 ? (
                    <div className="text-center py-5 px-3 text-muted small">
                      No upcoming follow-ups scheduled.
                    </div>
                  ) : (
                    <div className="list-group list-group-flush">
                      {dashboard.upcoming_follow_ups.slice(0, 6).map((item) => {
                        const dateBadge = getFollowUpBadge(item.next_interaction_date);
                        return (
                          <Link
                            key={item.id}
                            to={`/leads/${item.lead_id}`}
                            className="list-group-item list-group-item-action px-3 py-2"
                          >
                            <div className="d-flex justify-content-between align-items-start gap-2">
                              <div className="min-w-0">
                                <div className="fw-medium text-dark small text-truncate">{item.lead_name}</div>
                                <div className="text-muted text-truncate" style={{ fontSize: '12px' }}>
                                  {item.message}
                                </div>
                              </div>
                              <div className="text-end flex-shrink-0 tabular-nums" style={{ fontSize: '12px' }}>
                                <div className="fw-medium text-dark">{formatDate(item.next_interaction_date)}</div>
                                {dateBadge && dateBadge.variant === 'danger' && (
                                  <span className="text-danger fw-medium">{dateBadge.label}</span>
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

            <div className="col-12 col-lg-4">
              <div className="card h-100">
                <div className="card-header">Recent activity</div>
                <div className="card-body p-0 crm-scroll-list">
                  {recentActivities.length === 0 ? (
                    <div className="text-center py-5 px-3 text-muted small">
                      No activity logged yet.
                    </div>
                  ) : (
                    <div className="list-group list-group-flush">
                      {recentActivities.slice(0, 6).map((act) => (
                        <Link
                          key={act.id}
                          to={`/leads/${act.lead_id}`}
                          className="list-group-item list-group-item-action px-3 py-2"
                        >
                          <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                            <span className="fw-medium text-dark small text-truncate">{act.lead_name}</span>
                            <ActivityTypeBadge type={act.activity_type} />
                          </div>
                          <div className="text-secondary text-truncate" style={{ fontSize: '12.5px' }}>
                            {act.message}
                          </div>
                          <div className="text-muted tabular-nums mt-1" style={{ fontSize: '11.5px' }}>
                            {act.updated_by_name} · {formatDateTime(act.created_at)}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Recently Added / Updated Leads Table */}
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Recently updated leads</span>
              <Link to="/leads" className="small text-decoration-none">
                View all
              </Link>
            </div>
            <div className="card-body p-0">
              {!dashboard.recent_leads || dashboard.recent_leads.length === 0 ? (
                <div className="text-center py-5 px-3">
                  <p className="text-muted small mb-2">No leads recorded yet.</p>
                  <Link to="/leads/new" className="btn btn-sm btn-primary">
                    New lead
                  </Link>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Lead</th>
                        <th>Company</th>
                        <th>Stage</th>
                        <th>Priority</th>
                        <th>Value</th>
                        {isAdmin && <th>Owner</th>}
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
                          <td className="small text-secondary">{lead.company || '—'}</td>
                          <td>
                            <StatusBadge
                              name={lead.status_name}
                              color={lead.status_color}
                              isActive={lead.status_is_active}
                            />
                          </td>
                          <td>
                            <PriorityTag priority={lead.priority} />
                          </td>
                          <td className="small tabular-nums">{formatCurrency(lead.deal_value)}</td>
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
        </>
      )}
    </div>
  );
}
