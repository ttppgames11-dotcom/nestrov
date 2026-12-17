import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import LeadBoard from '../components/LeadBoard';
import LeadFilters from '../components/LeadFilters';
import Pagination from '../components/Pagination';
import PriorityTag from '../components/PriorityTag';
import QuickFollowUpModal from '../components/QuickFollowUpModal';
import QuickPreviewDrawer from '../components/QuickPreviewDrawer';
import { LEAD_PRIORITIES } from '../constants/countryCodes';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate } from '../utils/formatters';

export default function LeadsListPage() {
  const { user, isAdmin } = useAuth();
  const canModifyLead = (row) => isAdmin || Number(row?.created_by) === Number(user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState(() => (searchParams.get('view') === 'board' ? 'board' : 'table'));
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [statusInput, setStatusInput] = useState(() => searchParams.get('status_id') || '');
  const [priorityInput, setPriorityInput] = useState(() => searchParams.get('priority') || '');
  const [sourceInput, setSourceInput] = useState(() => searchParams.get('source') || '');
  const [creatorInput, setCreatorInput] = useState(() => searchParams.get('created_by') || '');
  const [sortByInput, setSortByInput] = useState(() => searchParams.get('sort_by') || 'updated_at');
  const [sortDirInput, setSortDirInput] = useState(() => searchParams.get('sort_dir') || 'desc');

  const [leads, setLeads] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [creators, setCreators] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(() => location.state?.flash || null);

  // Interactive CRM states
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const [exportingFormat, setExportingFormat] = useState('');
  const [updatingStatusLeadId, setUpdatingStatusLeadId] = useState(null);
  const [previewLeadId, setPreviewLeadId] = useState(null);
  const [followUpTarget, setFollowUpTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const currentSearch = searchParams.get('search') || '';
  const currentStatusId = searchParams.get('status_id') || '';
  const currentPriority = searchParams.get('priority') || '';
  const currentSource = searchParams.get('source') || '';
  const currentCreatedBy = searchParams.get('created_by') || '';
  const currentSortBy = searchParams.get('sort_by') || 'updated_at';
  const currentSortDir = searchParams.get('sort_dir') || 'desc';
  const currentPage = Number(searchParams.get('page') || 1);
  const currentPerPage = Number(searchParams.get('per_page') || 10);

  useEffect(() => {
    setSearchInput(currentSearch);
    setStatusInput(currentStatusId);
    setPriorityInput(currentPriority);
    setSourceInput(currentSource);
    setCreatorInput(currentCreatedBy);
    setSortByInput(currentSortBy);
    setSortDirInput(currentSortDir);
    setViewMode(searchParams.get('view') === 'board' ? 'board' : 'table');
  }, [currentSearch, currentStatusId, currentPriority, currentSource, currentCreatedBy, currentSortBy, currentSortDir, searchParams]);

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
    setSelectedIds([]);
    try {
      const isBoard = viewMode === 'board';
      const params = {
        page: isBoard ? 1 : currentPage,
        per_page: isBoard ? 100 : currentPerPage,
        sort_by: currentSortBy,
        sort_dir: currentSortDir,
      };
      if (currentSearch) params.search = currentSearch;
      if (!isBoard && currentStatusId) params.status_id = currentStatusId;
      if (currentPriority) params.priority = currentPriority;
      if (currentSource) params.source = currentSource;
      if (isAdmin && currentCreatedBy) params.created_by = currentCreatedBy;

      const res = await axiosClient.get('/leads', { params });
      setLeads(res.data?.data?.leads || []);
      setPagination(res.data?.data?.pagination || null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load leads.').message);
    } finally {
      setLoading(false);
    }
  }, [viewMode, currentPage, currentPerPage, currentSearch, currentStatusId, currentPriority, currentSource, currentCreatedBy, currentSortBy, currentSortDir, isAdmin]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const updateQueryParams = (overrides) => {
    const next = new URLSearchParams();
    const s = overrides.search !== undefined ? overrides.search : searchInput;
    const st = overrides.status_id !== undefined ? overrides.status_id : statusInput;
    const pr = overrides.priority !== undefined ? overrides.priority : priorityInput;
    const src = overrides.source !== undefined ? overrides.source : sourceInput;
    const cb = overrides.created_by !== undefined ? overrides.created_by : creatorInput;
    const sb = overrides.sort_by !== undefined ? overrides.sort_by : sortByInput;
    const sd = overrides.sort_dir !== undefined ? overrides.sort_dir : sortDirInput;
    const pg = overrides.page !== undefined ? overrides.page : 1;
    const pp = overrides.per_page !== undefined ? overrides.per_page : currentPerPage;
    const vw = overrides.view !== undefined ? overrides.view : viewMode;

    if (s.trim()) next.set('search', s.trim());
    if (st) next.set('status_id', st);
    if (pr) next.set('priority', pr);
    if (src) next.set('source', src);
    if (isAdmin && cb) next.set('created_by', cb);
    if (sb !== 'updated_at') next.set('sort_by', sb);
    if (sd !== 'desc') next.set('sort_dir', sd);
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
    setPriorityInput('');
    setSourceInput('');
    setCreatorInput('');
    setSortByInput('updated_at');
    setSortDirInput('desc');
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
      setFlash({ type: 'success', message: `Moved "${lead.name}" to ${updated?.status_name || 'new stage'}.` });
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to update status.').message });
    } finally {
      setUpdatingStatusLeadId(null);
    }
  };

  const handleBulkAction = async (action, extraPayload = {}) => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    setFlash(null);

    try {
      const res = await axiosClient.post('/leads/bulk', {
        ids: selectedIds,
        action,
        ...extraPayload,
      });
      setFlash({ type: 'success', message: res.data?.message || 'Bulk update applied.' });
      setBulkDeleteConfirm(false);
      fetchLeads();
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Bulk action failed.').message });
      setBulkDeleteConfirm(false);
    } finally {
      setBulkProcessing(false);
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

  const handleExport = async (format = 'csv') => {
    if (!isAdmin) return;
    setExportingFormat(format);
    setFlash(null);
    try {
      const params = { format };
      if (currentSearch) params.search = currentSearch;
      if (currentStatusId) params.status_id = currentStatusId;
      if (currentPriority) params.priority = currentPriority;
      if (currentSource) params.source = currentSource;
      if (currentCreatedBy) params.created_by = currentCreatedBy;

      const res = await axiosClient.get('/leads/export', {
        params,
        responseType: 'blob',
      });

      const disposition = res.headers['content-disposition'] || '';
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
      const filename = filenameMatch?.[1] || `leads_export.${format}`;

      const mime =
        format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'text/csv;charset=utf-8;';
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: mime }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);

      setFlash({ type: 'success', message: `${format.toUpperCase()} export downloaded.` });
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to export leads.').message });
    } finally {
      setExportingFormat('');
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

  const toggleSelectAll = () => {
    if (leads.length > 0 && selectedIds.length === leads.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(leads.map((l) => l.id));
    }
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const activeStatuses = statuses.filter((s) => Number(s.is_active) === 1);
  const allSelected = leads.length > 0 && selectedIds.length === leads.length;

  const renderStageSelect = (row) => {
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
          disabled={isUpdating || !canModifyLead(row)}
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
  };

  const renderRowActions = (row, mobile = false) => {
    const allowed = canModifyLead(row);
    return (
      <div className={mobile ? 'crm-action-grid mt-3' : 'btn-group btn-group-sm crm-action-group'} role="group">
        <button
          type="button"
          className={`btn ${mobile ? 'btn-sm ' : ''}btn-outline-secondary`}
          onClick={() => setPreviewLeadId(row.id)}
        >
          Quick view
        </button>
        <button
          type="button"
          className={`btn ${mobile ? 'btn-sm ' : ''}btn-outline-secondary`}
          onClick={() => setFollowUpTarget(row)}
        >
          Follow-up
        </button>
        {allowed && (
          <>
            <Link to={`/leads/${row.id}/edit`} className={`btn ${mobile ? 'btn-sm ' : ''}btn-outline-secondary`}>
              Edit
            </Link>
            <button
              type="button"
              className={`btn ${mobile ? 'btn-sm ' : ''}btn-outline-danger`}
              onClick={() => setDeleteTarget(row)}
            >
              Delete
            </button>
          </>
        )}
      </div>
    );
  };

  const renderMobileLeadCard = (row) => (
    <div>
      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
        <div className="d-flex align-items-start gap-2 min-w-0">
          <input
            type="checkbox"
            className="form-check-input mt-1 flex-shrink-0"
            aria-label={`Select ${row.name}`}
            checked={selectedIds.includes(row.id)}
            onChange={() => toggleSelectRow(row.id)}
          />
          <div className="min-w-0">
            <Link to={`/leads/${row.id}`} className="fw-semibold text-decoration-none d-block text-truncate">
              {row.name}
            </Link>
            <div className="small text-muted text-truncate">
              {[row.company, row.job_title].filter(Boolean).join(' · ') || `#${row.id}`}
            </div>
          </div>
        </div>
        <span className="small fw-semibold tabular-nums flex-shrink-0">
          {formatCurrency(row.deal_value)}
        </span>
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
        <span className="small text-dark tabular-nums">
          {row.country_code} {row.phone}
        </span>
        <PriorityTag priority={row.priority} />
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        {renderStageSelect(row)}
        <div className="small text-muted tabular-nums">
          {row.next_interaction_date ? `Due ${formatDate(row.next_interaction_date)}` : 'No follow-up'}
          {isAdmin && row.creator_name ? ` · ${row.creator_name}` : ''}
        </div>
      </div>

      {renderRowActions(row, true)}
    </div>
  );

  const columns = [
    {
      key: 'select',
      header: (
        <input
          type="checkbox"
          className="form-check-input"
          aria-label="Select all visible leads"
          checked={allSelected}
          onChange={toggleSelectAll}
        />
      ),
      style: { width: '36px' },
      render: (row) => (
        <input
          type="checkbox"
          className="form-check-input"
          aria-label={`Select ${row.name}`}
          checked={selectedIds.includes(row.id)}
          onChange={() => toggleSelectRow(row.id)}
        />
      ),
    },
    {
      key: 'name',
      header: 'Lead & Company',
      render: (row) => (
        <div>
          <Link to={`/leads/${row.id}`} className="fw-medium text-decoration-none">
            {row.name}
          </Link>
          <div className="small text-muted">
            {[row.company, row.job_title].filter(Boolean).join(' · ') || `#${row.id}`}
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (row) => (
        <div>
          <div className="tabular-nums">{row.country_code} {row.phone}</div>
          {row.email && <div className="small text-muted">{row.email}</div>}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Stage',
      render: renderStageSelect,
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (row) => <PriorityTag priority={row.priority} />,
    },
    {
      key: 'deal_value',
      header: 'Value',
      render: (row) => <span className="tabular-nums">{formatCurrency(row.deal_value)}</span>,
    },
    {
      key: 'next_interaction_date',
      header: 'Follow-up',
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
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-end',
      cellClassName: 'text-end text-nowrap',
      render: (row) => renderRowActions(row, false),
    },
  ];

  return (
    <div>
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-4">
        <div>
          <h4 className="mb-1">{isAdmin ? 'All leads' : 'My leads'}</h4>
          <p className="text-muted small mb-0">
            {isAdmin ? 'Manage deals across all users' : 'Track and qualify your leads'}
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
            <div className="btn-group" role="group" aria-label="Import and export actions">
              <Link to="/leads/import" className="btn btn-outline-secondary">
                Import
              </Link>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={Boolean(exportingFormat)}
                onClick={() => handleExport('csv')}
              >
                {exportingFormat === 'csv' && <span className="spinner-border spinner-border-sm me-2" />}
                Export CSV
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={Boolean(exportingFormat)}
                onClick={() => handleExport('xlsx')}
              >
                {exportingFormat === 'xlsx' && <span className="spinner-border spinner-border-sm me-2" />}
                Excel
              </button>
            </div>
          )}
          <Link to="/leads/new" className="btn btn-primary">
            New lead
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
            priority={priorityInput}
            source={sourceInput}
            createdBy={creatorInput}
            sortBy={sortByInput}
            sortDir={sortDirInput}
            statuses={statuses}
            creators={creators}
            isAdmin={isAdmin}
            hideStatusFilter={viewMode === 'board'}
            onSearchChange={setSearchInput}
            onStatusChange={(val) => {
              setStatusInput(val);
              updateQueryParams({ status_id: val, page: 1 });
            }}
            onPriorityChange={(val) => {
              setPriorityInput(val);
              updateQueryParams({ priority: val, page: 1 });
            }}
            onSourceChange={(val) => {
              setSourceInput(val);
              updateQueryParams({ source: val, page: 1 });
            }}
            onCreatedByChange={(val) => {
              setCreatorInput(val);
              updateQueryParams({ created_by: val, page: 1 });
            }}
            onSortChange={(sb, sd) => {
              setSortByInput(sb);
              setSortDirInput(sd);
              updateQueryParams({ sort_by: sb, sort_dir: sd, page: 1 });
            }}
            onSubmit={handleApplyFilters}
            onReset={handleResetFilters}
          />
        </div>
      </div>

      {/* Bulk Action Bar */}
      {viewMode === 'table' && selectedIds.length > 0 && (
        <div className="bulk-action-bar d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <span className="small fw-medium tabular-nums">
            {selectedIds.length} lead(s) selected
          </span>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <select
              aria-label="Bulk move stage"
              className="form-select form-select-sm w-auto"
              value=""
              disabled={bulkProcessing}
              onChange={(e) => {
                if (e.target.value) handleBulkAction('status', { status_id: Number(e.target.value) });
              }}
            >
              <option value="">Move stage...</option>
              {activeStatuses.map((st) => (
                <option key={st.id} value={String(st.id)}>
                  {st.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Bulk set priority"
              className="form-select form-select-sm w-auto"
              value=""
              disabled={bulkProcessing}
              onChange={(e) => {
                if (e.target.value) handleBulkAction('priority', { priority: e.target.value });
              }}
            >
              <option value="">Set priority...</option>
              {LEAD_PRIORITIES.map((pr) => (
                <option key={pr.value} value={pr.value}>
                  {pr.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              disabled={bulkProcessing}
              onClick={() => setBulkDeleteConfirm(true)}
            >
              Delete selected
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={bulkProcessing}
              onClick={() => setSelectedIds([])}
            >
              Clear
            </button>
          </div>
        </div>
      )}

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
          onQuickView={(lead) => setPreviewLeadId(lead.id)}
        />
      ) : (
        <div className="card">
          <DataTable
            columns={columns}
            data={leads}
            loading={loading}
            error={error}
            onRetry={fetchLeads}
            renderMobileCard={renderMobileLeadCard}
            emptyTitle="No leads found"
            emptyDescription={
              currentSearch || currentStatusId || currentPriority || currentSource || currentCreatedBy
                ? 'Clear active filters to view all available leads.'
                : 'Create a lead to get started.'
            }
            emptyAction={
              currentSearch || currentStatusId || currentPriority || currentSource || currentCreatedBy ? (
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleResetFilters}>
                  Clear filters
                </button>
              ) : (
                <Link to="/leads/new" className="btn btn-sm btn-primary">
                  New lead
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

      <QuickPreviewDrawer
        leadId={previewLeadId}
        onClose={() => setPreviewLeadId(null)}
        onLogFollowUp={(lead) => {
          setPreviewLeadId(null);
          setFollowUpTarget(lead);
        }}
        onStatusUpdated={(updated) => {
          setLeads((prev) => prev.map((item) => (Number(item.id) === Number(updated.id) ? updated : item)));
        }}
      />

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

      <ConfirmDialog
        open={bulkDeleteConfirm}
        title="Delete selected leads"
        message={`Permanently delete ${selectedIds.length} selected lead(s) and their follow-up history?`}
        confirmLabel="Delete all"
        confirmVariant="danger"
        loading={bulkProcessing}
        onConfirm={() => handleBulkAction('delete')}
        onCancel={() => setBulkDeleteConfirm(false)}
      />
    </div>
  );
}
