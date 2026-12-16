import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import LeadFilters from '../components/LeadFilters';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateTime } from '../utils/formatters';

export default function LeadsListPage() {
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  // Filter draft inputs vs committed URL query parameters
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [statusInput, setStatusInput] = useState(() => searchParams.get('status_id') || '');
  const [creatorInput, setCreatorInput] = useState(() => searchParams.get('created_by') || '');

  const [leads, setLeads] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [creators, setCreators] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(() => location.state?.flash || null);

  const [exporting, setExporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const currentSearch = searchParams.get('search') || '';
  const currentStatusId = searchParams.get('status_id') || '';
  const currentCreatedBy = searchParams.get('created_by') || '';
  const currentPage = Number(searchParams.get('page') || 1);
  const currentPerPage = Number(searchParams.get('per_page') || 10);

  // Sync URL params into inputs when user clicks Dashboard links or browser back/forward
  useEffect(() => {
    setSearchInput(currentSearch);
    setStatusInput(currentStatusId);
    setCreatorInput(currentCreatedBy);
  }, [currentSearch, currentStatusId, currentCreatedBy]);

  // Clear router location state flash after reading once
  useEffect(() => {
    if (location.state?.flash) {
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location, navigate]);

  // Load statuses (and creators list for Admin filter)
  useEffect(() => {
    let active = true;
    const loadDropdowns = async () => {
      try {
        const stRes = await axiosClient.get('/statuses');
        if (active) setStatuses(stRes.data?.data?.statuses || []);
      } catch {
        // Non-blocking
      }

      if (isAdmin) {
        try {
          const usrRes = await axiosClient.get('/users', { params: { per_page: 100 } });
          if (active) setCreators(usrRes.data?.data?.users || []);
        } catch {
          // Non-blocking
        }
      }
    };
    loadDropdowns();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page: currentPage,
        per_page: currentPerPage,
      };
      if (currentSearch) params.search = currentSearch;
      if (currentStatusId) params.status_id = currentStatusId;
      if (isAdmin && currentCreatedBy) params.created_by = currentCreatedBy;

      const res = await axiosClient.get('/leads', { params });
      setLeads(res.data?.data?.leads || []);
      setPagination(res.data?.data?.pagination || null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load leads.').message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, currentPerPage, currentSearch, currentStatusId, currentCreatedBy, isAdmin]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const updateQueryParams = (overrides) => {
    const next = new URLSearchParams();
    const s = overrides.search !== undefined ? overrides.search : searchInput;
    const st = overrides.status_id !== undefined ? overrides.status_id : statusInput;
    const cb = overrides.created_by !== undefined ? overrides.created_by : creatorInput;
    const pg = overrides.page !== undefined ? overrides.page : 1;
    const pp = overrides.per_page !== undefined ? overrides.per_page : currentPerPage;

    if (s.trim()) next.set('search', s.trim());
    if (st) next.set('status_id', st);
    if (isAdmin && cb) next.set('created_by', cb);
    if (pg > 1) next.set('page', String(pg));
    if (pp !== 10) next.set('per_page', String(pp));

    setSearchParams(next);
  };

  const handleApplyFilters = () => {
    updateQueryParams({ page: 1 });
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setStatusInput('');
    setCreatorInput('');
    setSearchParams(new URLSearchParams());
  };

  const handleExportCsv = async () => {
    if (!isAdmin) return;
    setExporting(true);
    setFlash(null);
    try {
      const params = {};
      if (currentSearch) params.search = currentSearch;
      if (currentStatusId) params.status_id = currentStatusId;
      if (currentCreatedBy) params.created_by = currentCreatedBy;

      const res = await axiosClient.get('/leads/export', {
        params,
        responseType: 'blob',
      });

      const disposition = res.headers['content-disposition'] || '';
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
      const filename = filenameMatch?.[1] || 'leads_export.csv';

      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);

      setFlash({ type: 'success', message: 'CSV export downloaded successfully.' });
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to export CSV.').message });
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/leads/${deleteTarget.id}`);
      setFlash({ type: 'success', message: `Lead "${deleteTarget.name}" deleted successfully.` });
      setDeleteTarget(null);
      fetchLeads();
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to delete lead.').message });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id',
      header: 'ID',
      render: (row) => <span className="text-muted fw-medium">#{row.id}</span>,
    },
    {
      key: 'name',
      header: 'Lead Name',
      render: (row) => (
        <Link to={`/leads/${row.id}`} className="fw-semibold text-decoration-none">
          {row.name}
        </Link>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => (
        <span className="font-monospace">
          {row.country_code} {row.phone}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge name={row.status_name} color={row.status_color} isActive={row.status_is_active} />
      ),
    },
    {
      key: 'next_interaction_date',
      header: 'Next Follow-up',
      render: (row) => (
        <span className="small text-muted">
          {row.next_interaction_date ? formatDate(row.next_interaction_date) : '—'}
        </span>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'creator_name',
            header: 'Creator',
            render: (row) => <span className="small">{row.creator_name || '—'}</span>,
          },
        ]
      : []),
    {
      key: 'updated_at',
      header: 'Updated At',
      render: (row) => <span className="small text-muted">{formatDateTime(row.updated_at)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-end',
      cellClassName: 'text-end text-nowrap',
      render: (row) => (
        <div className="btn-group btn-group-sm" role="group">
          <Link to={`/leads/${row.id}`} className="btn btn-outline-primary" title="View Details & Updates">
            <i className="bi bi-eye" />
          </Link>
          <Link to={`/leads/${row.id}/edit`} className="btn btn-outline-secondary" title="Edit Lead">
            <i className="bi bi-pencil" />
          </Link>
          <button
            type="button"
            className="btn btn-outline-danger"
            title="Delete Lead"
            onClick={() => setDeleteTarget(row)}
          >
            <i className="bi bi-trash" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">{isAdmin ? 'All Leads' : 'My Leads'}</h3>
          <p className="text-muted small mb-0">
            {isAdmin
              ? 'Manage, filter, import, and export leads across all users.'
              : 'View and manage leads created by your account.'}
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {isAdmin && (
            <>
              <Link to="/leads/import" className="btn btn-outline-primary">
                <i className="bi bi-upload me-1" />
                Import CSV
              </Link>
              <button
                type="button"
                className="btn btn-outline-success"
                disabled={exporting}
                onClick={handleExportCsv}
              >
                {exporting ? (
                  <span className="spinner-border spinner-border-sm me-1" />
                ) : (
                  <i className="bi bi-download me-1" />
                )}
                Export CSV
              </button>
            </>
          )}
          <Link to="/leads/new" className="btn btn-primary">
            <i className="bi bi-plus-lg me-1" />
            Add Lead
          </Link>
        </div>
      </div>

      {flash && (
        <AlertMessage type={flash.type} message={flash.message} onClose={() => setFlash(null)} />
      )}

      <div className="card border-0 shadow-sm mb-3">
        <div className="card-body">
          <LeadFilters
            search={searchInput}
            statusId={statusInput}
            createdBy={creatorInput}
            statuses={statuses}
            creators={creators}
            isAdmin={isAdmin}
            onSearchChange={setSearchInput}
            onStatusChange={(val) => {
              setStatusInput(val);
              updateQueryParams({ status_id: val, page: 1 });
            }}
            onCreatedByChange={(val) => {
              setCreatorInput(val);
              updateQueryParams({ created_by: val, page: 1 });
            }}
            onSubmit={handleApplyFilters}
            onReset={handleResetFilters}
          />
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={leads}
            loading={loading}
            error={error}
            onRetry={fetchLeads}
            emptyTitle="No leads matched your filters"
            emptyDescription={
              currentSearch || currentStatusId || currentCreatedBy
                ? 'Try clearing your search or status filter.'
                : 'Add your first lead to get started.'
            }
            emptyAction={
              currentSearch || currentStatusId || currentCreatedBy ? (
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleResetFilters}>
                  Clear Filters
                </button>
              ) : (
                <Link to="/leads/new" className="btn btn-sm btn-primary">
                  <i className="bi bi-plus-lg me-1" />
                  Add Lead
                </Link>
              )
            }
          />

          {!loading && !error && pagination && (
            <Pagination
              pagination={pagination}
              onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
              onPerPageChange={(nextPerPage) => updateQueryParams({ per_page: nextPerPage, page: 1 })}
            />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Lead"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.country_code} ${deleteTarget.phone})? All follow-up history for this lead will also be permanently removed.`
            : ''
        }
        confirmLabel="Delete Lead"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
