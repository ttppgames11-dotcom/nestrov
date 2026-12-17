import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import PriorityTag from '../components/PriorityTag';
import QuickFollowUpModal from '../components/QuickFollowUpModal';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../utils/formatters';

export default function FollowUpsPage() {
  const { isAdmin } = useAuth();

  const [bucket, setBucket] = useState('all');
  const [search, setSearch] = useState('');
  const [summary, setSummary] = useState({ all: 0, overdue: 0, today: 0, upcoming: 0 });
  const [items, setItems] = useState([]);
  const [statuses, setStatuses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(null);
  const [followUpTarget, setFollowUpTarget] = useState(null);

  useEffect(() => {
    axiosClient
      .get('/statuses')
      .then((res) => setStatuses(res.data?.data?.statuses || []))
      .catch(() => {});
  }, []);

  const fetchQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/follow-ups', {
        params: { bucket, search: search.trim() || undefined },
      });
      setSummary(res.data?.data?.summary || { all: 0, overdue: 0, today: 0, upcoming: 0 });
      setItems(res.data?.data?.items || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load follow-up queue.').message);
    } finally {
      setLoading(false);
    }
  }, [bucket, search]);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const handleFollowUpSaved = () => {
    setFollowUpTarget(null);
    setFlash({ type: 'success', message: 'Follow-up outcome logged.' });
    fetchQueue();
  };

  const tabs = [
    { key: 'all', label: 'All scheduled', count: summary.all },
    { key: 'overdue', label: 'Overdue', count: summary.overdue, danger: summary.overdue > 0 },
    { key: 'today', label: 'Due today', count: summary.today },
    { key: 'upcoming', label: 'Upcoming', count: summary.upcoming },
  ];

  return (
    <div>
      <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-4">
        <div>
          <h4 className="mb-1">Follow-ups</h4>
          <p className="text-muted small mb-0">
            Scheduled next interactions across {isAdmin ? 'all leads' : 'your leads'}
          </p>
        </div>
        <Link to="/leads" className="btn btn-outline-secondary">
          All leads
        </Link>
      </div>

      {flash && (
        <AlertMessage type={flash.type} message={flash.message} onClose={() => setFlash(null)} />
      )}

      <div className="card mb-3">
        <div className="card-body py-3">
          <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
            <div className="d-flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`btn btn-sm ${bucket === t.key ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setBucket(t.key)}
                >
                  <span>{t.label}</span>
                  <span
                    className={`ms-2 tabular-nums ${
                      bucket !== t.key && t.danger ? 'text-danger fw-semibold' : 'opacity-75'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex-grow-1 flex-md-grow-0" style={{ minWidth: '250px' }}>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Filter by lead, company, or note"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border spinner-border-sm text-secondary" role="status">
              <span className="visually-hidden">Loading</span>
            </div>
            <p className="text-muted small mt-2 mb-0">Loading follow-ups</p>
          </div>
        ) : error ? (
          <div className="text-center py-5">
            <p className="text-danger mb-2">{error}</p>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={fetchQueue}>
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-5 text-muted small">
            No follow-ups in this view.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Due date</th>
                  <th>Lead</th>
                  <th>Stage</th>
                  <th>Priority</th>
                  <th>Value</th>
                  <th>Last note</th>
                  {isAdmin && <th>Owner</th>}
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="tabular-nums text-nowrap">
                      <div className={`fw-medium ${item.bucket === 'overdue' ? 'text-danger' : 'text-dark'}`}>
                        {formatDate(item.next_interaction_date)}
                      </div>
                      <small className={item.bucket === 'overdue' ? 'text-danger' : 'text-muted'}>
                        {item.bucket === 'overdue' ? 'Overdue' : item.bucket === 'today' ? 'Today' : 'Upcoming'}
                      </small>
                    </td>
                    <td>
                      <Link to={`/leads/${item.lead_id}`} className="fw-medium text-decoration-none">
                        {item.lead_name}
                      </Link>
                      <div className="small text-muted tabular-nums">
                        {item.company ? `${item.company} · ` : ''}{item.country_code} {item.phone}
                      </div>
                    </td>
                    <td>
                      <StatusBadge name={item.status_name} color={item.status_color} />
                    </td>
                    <td>
                      <PriorityTag priority={item.priority} />
                    </td>
                    <td className="small tabular-nums">{formatCurrency(item.deal_value)}</td>
                    <td className="small text-secondary" style={{ maxWidth: '280px' }}>
                      <div className="text-truncate" title={item.message}>{item.message}</div>
                    </td>
                    {isAdmin && <td className="small text-secondary">{item.owner_name}</td>}
                    <td className="text-end text-nowrap">
                      <div className="btn-group btn-group-sm">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            setFollowUpTarget({
                              id: item.lead_id,
                              name: item.lead_name,
                              company: item.company,
                              country_code: item.country_code,
                              phone: item.phone,
                              status_id: item.status_id,
                            })
                          }
                        >
                          Log outcome
                        </button>
                        <Link to={`/leads/${item.lead_id}`} className="btn btn-outline-secondary">
                          Open
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <QuickFollowUpModal
        lead={followUpTarget}
        statuses={statuses}
        onClose={() => setFollowUpTarget(null)}
        onSaved={handleFollowUpSaved}
      />
    </div>
  );
}
