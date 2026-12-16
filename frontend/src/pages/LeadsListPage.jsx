import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import LeadBoard from '../components/LeadBoard';
import LeadFilters from '../components/LeadFilters';
import Pagination from '../components/Pagination';
import QuickFollowUpModal from '../components/QuickFollowUpModal';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateTime } from '../utils/formatters';

export default function LeadsListPage() {
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState(() => (searchParams.get('view') === 'board' ? 'board' : 'table'));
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
  const [updatingStatusLeadId, setUpdatingStatusLeadId] = useState(null);
  const [followUpTarget, setFollowUpTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const currentSearch = searchParams.get('search') || '';
  const currentStatusId = searchParams.get('status_id') || '';
  const currentCreatedBy = searchParams.get('created_by') || '';
  const currentPage = Number(searchParams.get('page') || 1);
  const currentPerPage = Number(searchParams.get('per_page') || 10);

  useEffect(() => {
    setSearchInput(currentSearch);
    setStatusInput(currentStatusId);
    setCreatorInput(currentCreatedBy);
    setViewMode(searchParams.get('view') === 'board' ? 'board' : 'table');
  }, [currentSearch, currentStatusId, currentCreatedBy, searchParams]);

  useEffect(() => {
    if (location.state?.flash) {
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location, navigate]);

  useEffect(() => {
    let active = true;
    const loadDropdowns = async () => {
      try {
        const stRes = await axiosClient.get('/statuses');
        if (active) setStatuses(stRes.data?.data?.statuses || []);
      } catch {
        // Ignore dropdown load error
      }

      if (isAdmin) {
        try {
          const usrRes = await axiosClient.get('/users', { params: { per_page: 100 } });
          if (active) setCreators(usrRes.data?.data?.users || []);
        } catch {
          // Ignore dropdown load error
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
      const isBoard = viewMode === 'board';
      const params = {
        page: isBoard ? 1 : currentPage,
        per_page: isBoard ? 100 : currentPerPage,
      };
      if (currentSearch) params.search = currentSearch;
      if (!isBoard && currentStatusId) params.status_id = currentStatusId;
      if (isAdmin && currentCreatedBy) params.created_by = currentCreatedBy;

      const res = await axiosClient.get('/leads', { params });
      setLeads(res.data?.data?.leads || []);
      setPagination(res.data?.data?.pagination || null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load leads.').message);
    } finally {
      setLoading(false);
    }
  }, [viewMode, currentPage, currentPerPage, currentSearch, currentStatusId, currentCreatedBy, isAdmin]);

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
    const vw = overrides.view !== undefined ? overrides.view : viewMode;

    if (s.trim()) next.set('search', s.trim());
    if (st) next.set('status_id', st);
    if (isAdmin && cb) next.set('created_by', cb);
    if (vw === 'board') next.set('view', 'board');
    if (vw !== 'board' && pg > 1) next.set('page', String(pg));
    if (vw !== 'board' && pp !== 10) next.set('per_page', String(pp));

    setSearchParams(next);
  };

  const handleApplyFilters = () => {
    updateQueryParams({ page: 1 });
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setStatusInput('');
    setCreatorInput('');
    const next = new URLSearchParams();
    if (viewMode === 'board') next.set('view', 'board');
    setSearchParams(next);
  };

  const handleInlineStatusChange = async (lead, nextStatusId) => {
    if (!nextStatusId || Number(lead.status_id) === Number(nextStatusId)) return;
    setUpdatingStatusLeadId(lead.id);
    setFlash(null);

    try {
      const res = await axiosClient.patch(`/leads/${lead.id}/status`, {
        status_id: Number(nextStatusId),
      });
      const updated = res.data?.data?.lead;
      if (updated) {
        setLeads((prev) => prev.map((item) => (Number(item.id) === Number(lead.id) ? updated : item)));
      }
      setFlash({ type: 'success', message: `Moved "${lead.name}" to ${updated?.status_name || 'new status'}.` });
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to update status.').message });
    } finally {
      setUpdatingStatusLeadId(null);
    }
  };

  const handleQuickFollowUpSaved = (updatedLead) => {
    if (updatedLead) {
      setLeads((prev) => prev.map((item) => (Number(item.id) === Number(updatedLead.id) ? updatedLead : item)));
    }
    setFollowUpTarget(null);
    setFlash({ type: 'success', message: 'Follow-up logged.' });
    fetchLeads();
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

      setFlash({ type: 'success', message: 'CSV export downloaded.' });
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
      setFlash({ type: 'success', message: `Deleted lead "${deleteTarget.name}".` });
      setDeleteTarget(null);
      fetchLeads();
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to delete lead.').message });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const activeStatuses = statuses.filter((s) => Number(s.is_active) === 1);

  const columns = [
    {
      key: 'id',
      header: 'ID',
      render: (row) => <span className="text-muted tabular-nums">#{row.id}</span>,
    },
    {
      key: 'name',
      header: 'Name',
      render: (row) => (
        <Link to={`/leads/${row.id}`} className="fw-medium text-decoration-none">
          {row.name}
        </Link>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => (
        <span className="tabular-nums">
          {row.country_code} {row.phone}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Stage',
      render: (row) => {
        const dotColor = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'dark'].includes(
          row.status_color
        )
          ? row.status_color
          : 'secondary';
        const isUpdating = Number(updatingStatusLeadId) === Number(row.id);

        return (
          <div className="inline-stage-wrap">
            <span className={`status-dot status-dot-${dotColor}`} aria-hidden="true" />
            <select
              aria-label={`Stage for ${row.name}`}
              className="inline-stage-select"
              value={String(row.status_id)}
              disabled={isUpdating}
              onChange={(e) => handleInlineStatusChange(row, Number(e.target.value))}
            >
              {activeStatuses.map((st) => (
                <option key={st.id} value={String(st.id)}>
                  {st.name}
                </option>
              ))}
              {Number(row.status_is_active) === 0 && (
                <option value={String(row.status_id)}>{row.status_name} (Inactive)</option>
              )}
            </select>
          </div>
        );
      },
    },
    {
      key: 'next_interaction_date',
      header: 'Next follow-up',
      render: (row) => (
        <span className="small text-muted tabular-nums">
          {row.next_interaction_date ? formatDate(row.next_interaction_date) : '—'}
        </span>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'creator_name',
            header: 'Owner',
            render: (row) => <span className="small text-secondary">{row.creator_name || '—'}</span>,
          },
        ]
      : []),
    {
      key: 'updated_at',
      header: 'Updated',
      render: (row) => <span className="small text-muted tabular-nums">{formatDateTime(row.updated_at)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-end',
      cellClassName: 'text-end text-nowrap',
      render: (row) => (
        <div className="btn-group btn-group-sm" role="group">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => setFollowUpTarget(row)}
          >
            Follow-up
          </button>
          <Link to={`/leads/${row.id}`} className="btn btn-outline-secondary">
            View
          </Link>
          <Link to={`/leads/${row.id}/edit`} className="btn btn-outline-secondary">
            Edit
          </Link>
          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={() => setDeleteTarget(row)}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-4">
        <div>
          <h4 className="mb-1">{isAdmin ? 'All leads' : 'My leads'}</h4>
          <p className="text-muted small mb-0">
            {isAdmin ? 'Manage deals across all users' : 'Track and follow up on your assigned leads'}
          </p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="view-switcher" role="group" aria-label="View mode">
            <button
              type="button"
              className={`view-switch-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => updateQueryParams({ view: 'table', page: 1 })}
            >
              Table
            </button>
            <button
              type="button"
              className={`view-switch-btn ${viewMode === 'board' ? 'active' : ''}`}
              onClick={() => updateQueryParams({ view: 'board', status_id: '' })}
            >
              Pipeline
            </button>
          </div>

          {isAdmin && (
            <>
              <Link to="/leads/import" className="btn btn-outline-secondary">
                Import CSV
              </Link>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={exporting}
                onClick={handleExportCsv}
              >
                {exporting && <span className="spinner-border spinner-border-sm me-2" />}
                Export CSV
              </button>
            </>
          )}
          <Link to="/leads/new" className="btn btn-primary">
            Add lead
          </Link>
        </div>
      </div>

      {flash && (
        <AlertMessage type={flash.type} message={flash.message} onClose={() => setFlash(null)} />
      )}

      <div className="card mb-3">
        <div className="card-body">
          <LeadFilters
            search={searchInput}
            statusId={statusInput}
            createdBy={creatorInput}
            statuses={statuses}
            creators={creators}
            isAdmin={isAdmin}
            hideStatusFilter={viewMode === 'board'}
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

      {viewMode === 'board' ? (
        <LeadBoard
          leads={leads}
          statuses={statuses}
          isAdmin={isAdmin}
          loading={loading}
          error={error}
          updatingId={updatingStatusLeadId}
          onRetry={fetchLeads}
          onStatusChange={handleInlineStatusChange}
          onQuickFollowUp={setFollowUpTarget}
        />
      ) : (
        <div className="card">
          <DataTable
            columns={columns}
            data={leads}
            loading={loading}
            error={error}
            onRetry={fetchLeads}
            emptyTitle="No leads found"
            emptyDescription={
              currentSearch || currentStatusId || currentCreatedBy
                ? 'Clear active filters to view all available leads.'
                : 'Create a lead to get started.'
            }
            emptyAction={
              currentSearch || currentStatusId || currentCreatedBy ? (
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleResetFilters}>
                  Clear filters
                </button>
              ) : (
                <Link to="/leads/new" className="btn btn-sm btn-primary">
                  Add lead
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
      )}

      <QuickFollowUpModal
        lead={followUpTarget}
        statuses={statuses}
        onClose={() => setFollowUpTarget(null)}
        onSaved={handleQuickFollowUpSaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete lead"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}" (${deleteTarget.country_code} ${deleteTarget.phone})? Follow-up history for this lead will also be removed.`
            : ''
        }
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
