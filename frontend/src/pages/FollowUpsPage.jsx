import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import DataTable from '../components/DataTable';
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

  const openOutcomeModal = (item) => {
    setFollowUpTarget({
      id: item.lead_id,
      name: item.lead_name,
      company: item.company,
      country_code: item.country_code,
      phone: item.phone,
      status_id: item.status_id,
    });
  };

  const tabs = [
    { key: 'all', label: 'All scheduled', count: summary.all },
    { key: 'overdue', label: 'Overdue', count: summary.overdue, danger: summary.overdue > 0 },
    { key: 'today', label: 'Due today', count: summary.today },
    { key: 'upcoming', label: 'Upcoming', count: summary.upcoming },
  ];

  const bucketLabel = (b) => (b === 'overdue' ? 'Overdue' : b === 'today' ? 'Today' : 'Upcoming');

  const columns = [
    {
      key: 'next_interaction_date',
      header: 'Due date',
      cellClassName: 'tabular-nums text-nowrap',
      render: (item) => (
        <>
          <div className={`fw-medium ${item.bucket === 'overdue' ? 'text-danger' : 'text-dark'}`}>
            {formatDate(item.next_interaction_date)}
          </div>
          <small className={item.bucket === 'overdue' ? 'text-danger' : 'text-muted'}>
            {bucketLabel(item.bucket)}
          </small>
        </>
      ),
    },
    {
      key: 'lead',
      header: 'Lead',
      render: (item) => (
        <>
          <Link to={`/leads/${item.lead_id}`} className="fw-medium text-decoration-none">
            {item.lead_name}
          </Link>
          <div className="small text-muted tabular-nums">
            {item.company ? `${item.company} · ` : ''}{item.country_code} {item.phone}
          </div>
        </>
      ),
    },
    {
      key: 'status',
      header: 'Stage',
      render: (item) => <StatusBadge name={item.status_name} color={item.status_color} />,
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (item) => <PriorityTag priority={item.priority} />,
    },
    {
      key: 'deal_value',
      header: 'Value',
      cellClassName: 'small tabular-nums',
      render: (item) => formatCurrency(item.deal_value),
    },
    {
      key: 'message',
      header: 'Last note',
      render: (item) => (
        <div className="small text-secondary text-truncate" style={{ maxWidth: '280px' }} title={item.message}>
          {item.message}
        </div>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'owner',
            header: 'Owner',
            render: (item) => <span className="small text-secondary">{item.owner_name}</span>,
          },
        ]
      : []),
    {
      key: 'actions',
      header: 'Action',
      headerClassName: 'text-end',
      cellClassName: 'text-end text-nowrap',
      render: (item) => (
        <div className="btn-group btn-group-sm crm-action-group">
          <button type="button" className="btn btn-outline-secondary" onClick={() => openOutcomeModal(item)}>
            Log outcome
          </button>
          <Link to={`/leads/${item.lead_id}`} className="btn btn-outline-secondary">
            Open
          </Link>
        </div>
      ),
    },
  ];

  const renderMobileCard = (item) => (
    <div>
      <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
        <div className="min-w-0">
          <Link to={`/leads/${item.lead_id}`} className="fw-semibold text-decoration-none d-block text-truncate">
            {item.lead_name}
          </Link>
          <div className="small text-muted tabular-nums">
            {item.company ? `${item.company} · ` : ''}{item.country_code} {item.phone}
          </div>
        </div>
        <div className="text-end flex-shrink-0 tabular-nums">
          <div className={`small fw-semibold ${item.bucket === 'overdue' ? 'text-danger' : 'text-dark'}`}>
            {formatDate(item.next_interaction_date)}
          </div>
          <div className={item.bucket === 'overdue' ? 'text-danger' : 'text-muted'} style={{ fontSize: '11.5px' }}>
            {bucketLabel(item.bucket)}
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap align-items-center gap-2 my-2">
        <StatusBadge name={item.status_name} color={item.status_color} />
        <PriorityTag priority={item.priority} />
        {item.deal_value !== null && item.deal_value !== undefined && (
          <span className="small fw-medium tabular-nums">{formatCurrency(item.deal_value)}</span>
        )}
      </div>

      {item.message && (
        <div className="small text-secondary mb-2">{item.message}</div>
      )}

      <div className="crm-action-grid mt-2">
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => openOutcomeModal(item)}>
          Log outcome
        </button>
        <Link to={`/leads/${item.lead_id}`} className="btn btn-sm btn-outline-secondary">
          Open lead
        </Link>
      </div>
    </div>
  );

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
          <div className="d-flex flex-column flex-md-row align-items-stretch align-items-md-center justify-content-between gap-3">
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

            <div className="flex-grow-1 flex-md-grow-0" style={{ minWidth: '220px' }}>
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
        <DataTable
          columns={columns}
          data={items}
          loading={loading}
          error={error}
          onRetry={fetchQueue}
          renderMobileCard={renderMobileCard}
          emptyTitle="No follow-ups in this view"
          emptyDescription="Scheduled follow-up reminders for your leads will appear here."
        />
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
