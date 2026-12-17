import { useCallback, useEffect, useState } from 'react';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import { STATUS_COLORS } from '../constants/countryCodes';
import { validateStatusForm } from '../utils/validators';

export default function StatusesPage() {
  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState(null);
  const [formValues, setFormValues] = useState({
    name: '',
    color: 'primary',
    sort_order: 0,
    is_active: 1,
  });
  const [formErrors, setFormErrors] = useState({});
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const [toggleTarget, setToggleTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchStatuses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/statuses');
      setStatuses(res.data?.data?.statuses || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load statuses.').message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatuses();
  }, [fetchStatuses]);

  const openCreateModal = () => {
    const nextOrder = statuses.length > 0 ? Math.max(...statuses.map((s) => Number(s.sort_order || 0))) + 1 : 1;
    setEditingStatus(null);
    setFormValues({ name: '', color: 'primary', sort_order: nextOrder, is_active: 1 });
    setFormErrors({});
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (st) => {
    setEditingStatus(st);
    setFormValues({
      name: st.name,
      color: st.color || 'secondary',
      sort_order: Number(st.sort_order || 0),
      is_active: Number(st.is_active),
    });
    setFormErrors({});
    setModalError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const localErrors = validateStatusForm(formValues);
    if (Object.keys(localErrors).length > 0) {
      setFormErrors(localErrors);
      return;
    }

    setSaving(true);
    setFormErrors({});
    setModalError('');

    const payload = {
      name: formValues.name.trim(),
      color: formValues.color,
      sort_order: Number(formValues.sort_order || 0),
      is_active: Number(formValues.is_active),
    };

    try {
      if (editingStatus) {
        await axiosClient.put(`/statuses/${editingStatus.id}`, payload);
        setFlash({ type: 'success', message: `Updated status "${payload.name}".` });
      } else {
        await axiosClient.post('/statuses', payload);
        setFlash({ type: 'success', message: `Created status "${payload.name}".` });
      }
      setModalOpen(false);
      fetchStatuses();
    } catch (err) {
      const parsed = extractApiError(err, 'Failed to save status.');
      setFormErrors(parsed.errors);
      setModalError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    setActionLoading(true);
    try {
      const res = await axiosClient.patch(`/statuses/${toggleTarget.id}/toggle`);
      setFlash({ type: 'success', message: res.data?.message || 'Status updated.' });
      setToggleTarget(null);
      fetchStatuses();
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to toggle status.').message });
      setToggleTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      await axiosClient.delete(`/statuses/${deleteTarget.id}`);
      setFlash({ type: 'success', message: `Deleted status "${deleteTarget.name}".` });
      setDeleteTarget(null);
      fetchStatuses();
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to delete status.').message });
      setDeleteTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const renderStatusActions = (row, mobile = false) => {
    const isActive = Number(row.is_active) === 1;
    return (
      <div className={mobile ? 'd-flex flex-wrap gap-2 mt-2' : 'btn-group btn-group-sm crm-action-group'}>
        <button
          type="button"
          className={`btn ${mobile ? 'btn-sm flex-fill ' : ''}btn-outline-secondary`}
          onClick={() => openEditModal(row)}
        >
          Edit
        </button>
        <button
          type="button"
          className={`btn ${mobile ? 'btn-sm flex-fill ' : ''}btn-outline-secondary`}
          onClick={() => setToggleTarget(row)}
        >
          {isActive ? 'Deactivate' : 'Activate'}
        </button>
        <button
          type="button"
          className={`btn ${mobile ? 'btn-sm flex-fill ' : ''}btn-outline-danger`}
          onClick={() => setDeleteTarget(row)}
        >
          Delete
        </button>
      </div>
    );
  };

  const renderMobileStatusCard = (row) => (
    <div>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
        <StatusBadge name={row.name} color={row.color} isActive={row.is_active} />
        <span className="small text-muted tabular-nums">Order {row.sort_order}</span>
      </div>
      <div className="d-flex justify-content-between align-items-center small text-secondary my-2 tabular-nums">
        <span>{Number(row.is_active) === 1 ? 'Active' : 'Inactive'}</span>
        <span>{row.leads_count ?? 0} lead(s)</span>
      </div>
      {renderStatusActions(row, true)}
    </div>
  );

  const columns = [
    {
      key: 'sort_order',
      header: 'Order',
      render: (row) => <span className="text-muted tabular-nums">{row.sort_order}</span>,
    },
    {
      key: 'name',
      header: 'Name',
      render: (row) => <span className="fw-medium">{row.name}</span>,
    },
    {
      key: 'preview',
      header: 'Tag',
      render: (row) => <StatusBadge name={row.name} color={row.color} isActive={row.is_active} />,
    },
    {
      key: 'leads_count',
      header: 'Leads',
      render: (row) => <span className="tabular-nums">{row.leads_count ?? 0}</span>,
    },
    {
      key: 'is_active',
      header: 'State',
      render: (row) => (
        <span className="small text-secondary">
          {Number(row.is_active) === 1 ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-end',
      cellClassName: 'text-end text-nowrap',
      render: (row) => renderStatusActions(row, false),
    },
  ];

  return (
    <div>
      <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-4">
        <div>
          <h4 className="mb-1">Lead statuses</h4>
          <p className="text-muted small mb-0">
            Manage available statuses. Statuses in use can be deactivated instead of deleted.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          Add status
        </button>
      </div>

      {flash && (
        <AlertMessage type={flash.type} message={flash.message} onClose={() => setFlash(null)} />
      )}

      <div className="card">
        <DataTable
          columns={columns}
          data={statuses}
          loading={loading}
          error={error}
          onRetry={fetchStatuses}
          renderMobileCard={renderMobileStatusCard}
          emptyTitle="No lead statuses found"
          emptyDescription="Add a status to classify leads."
        />
      </div>

      {modalOpen && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title fs-6 fw-semibold">
                    {editingStatus ? `Edit status — ${editingStatus.name}` : 'Add lead status'}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                  />
                </div>
                <form onSubmit={handleSave} noValidate>
                  <div className="modal-body">
                    <AlertMessage
                      type="danger"
                      message={modalError}
                      onClose={() => setModalError('')}
                    />

                    <div className="mb-3">
                      <label htmlFor="statusName" className="form-label">
                        Name <span className="text-danger">*</span>
                      </label>
                      <input
                        id="statusName"
                        type="text"
                        className={`form-control ${formErrors.name ? 'is-invalid' : ''}`}
                        placeholder="Qualified"
                        value={formValues.name}
                        onChange={(e) => {
                          setFormValues((p) => ({ ...p, name: e.target.value }));
                          if (formErrors.name) setFormErrors((p) => ({ ...p, name: '' }));
                        }}
                      />
                      {formErrors.name && <div className="invalid-feedback">{formErrors.name}</div>}
                    </div>

                    <div className="row g-3 mb-3">
                      <div className="col-6">
                        <label htmlFor="statusColor" className="form-label">
                          Color indicator
                        </label>
                        <select
                          id="statusColor"
                          className="form-select"
                          value={formValues.color}
                          onChange={(e) => setFormValues((p) => ({ ...p, color: e.target.value }))}
                        >
                          {STATUS_COLORS.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-6">
                        <label htmlFor="statusOrder" className="form-label">
                          Sort order
                        </label>
                        <input
                          id="statusOrder"
                          type="number"
                          className="form-control"
                          value={formValues.sort_order}
                          onChange={(e) => setFormValues((p) => ({ ...p, sort_order: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label htmlFor="statusActive" className="form-label">
                        State
                      </label>
                      <select
                        id="statusActive"
                        className="form-select"
                        value={formValues.is_active}
                        onChange={(e) => setFormValues((p) => ({ ...p, is_active: Number(e.target.value) }))}
                      >
                        <option value={1}>Active</option>
                        <option value={0}>Inactive</option>
                      </select>
                    </div>

                    <div className="p-3 border rounded-2 d-flex align-items-center justify-content-between bg-light">
                      <span className="small text-muted">Preview</span>
                      <StatusBadge
                        name={formValues.name || 'Preview'}
                        color={formValues.color}
                        isActive={formValues.is_active}
                      />
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      disabled={saving}
                      onClick={() => setModalOpen(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving && <span className="spinner-border spinner-border-sm me-2" />}
                      {editingStatus ? 'Save changes' : 'Create status'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget && Number(toggleTarget.is_active) === 1 ? 'Deactivate status' : 'Activate status'}
        message={
          toggleTarget
            ? Number(toggleTarget.is_active) === 1
              ? `Deactivate "${toggleTarget.name}"? Existing leads keep this status, but it will be hidden for new leads.`
              : `Activate "${toggleTarget.name}" for new and updated leads?`
            : ''
        }
        confirmLabel={toggleTarget && Number(toggleTarget.is_active) === 1 ? 'Deactivate' : 'Activate'}
        confirmVariant={toggleTarget && Number(toggleTarget.is_active) === 1 ? 'danger' : 'primary'}
        loading={actionLoading}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete lead status"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Only statuses without referenced leads or history entries can be deleted.`
            : ''
        }
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={actionLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
