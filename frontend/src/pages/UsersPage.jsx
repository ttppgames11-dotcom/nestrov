import { useCallback, useEffect, useState } from 'react';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable from '../components/DataTable';
import Pagination from '../components/Pagination';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/formatters';
import { validateUserForm } from '../utils/validators';

export default function UsersPage() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // Add/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formValues, setFormValues] = useState({
    name: '',
    email: '',
    password: '',
    role: 'user',
    is_active: 1,
  });
  const [formErrors, setFormErrors] = useState({});
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  // Toggle confirmation
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, per_page: perPage };
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;
      if (activeFilter !== '') params.is_active = activeFilter;

      const res = await axiosClient.get('/users', { params });
      setUsers(res.data?.data?.users || []);
      setPagination(res.data?.data?.pagination || null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load users.').message);
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, roleFilter, activeFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormValues({ name: '', email: '', password: '', role: 'user', is_active: 1 });
    setFormErrors({});
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setFormValues({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      is_active: Number(u.is_active),
    });
    setFormErrors({});
    setModalError('');
    setModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const isEdit = Boolean(editingUser);
    const localErrors = validateUserForm(formValues, isEdit);
    if (Object.keys(localErrors).length > 0) {
      setFormErrors(localErrors);
      return;
    }

    setSaving(true);
    setFormErrors({});
    setModalError('');

    const payload = {
      name: formValues.name.trim(),
      email: formValues.email.trim(),
      role: formValues.role,
      is_active: Number(formValues.is_active),
    };
    if (formValues.password) {
      payload.password = formValues.password;
    }

    try {
      if (isEdit) {
        await axiosClient.put(`/users/${editingUser.id}`, payload);
        setFlash({ type: 'success', message: `User "${payload.name}" updated successfully.` });
      } else {
        await axiosClient.post('/users', payload);
        setFlash({ type: 'success', message: `User "${payload.name}" created successfully.` });
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err) {
      const parsed = extractApiError(err, 'Failed to save user.');
      setFormErrors(parsed.errors);
      setModalError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const res = await axiosClient.patch(`/users/${toggleTarget.id}/toggle`);
      setFlash({ type: 'success', message: res.data?.message || 'User status updated.' });
      setToggleTarget(null);
      fetchUsers();
    } catch (err) {
      setFlash({ type: 'danger', message: extractApiError(err, 'Failed to update user status.').message });
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  };

  const columns = [
    { key: 'id', header: 'ID', render: (row) => <span className="text-muted">#{row.id}</span> },
    {
      key: 'name',
      header: 'User',
      render: (row) => (
        <div>
          <div className="fw-semibold">
            {row.name}
            {Number(row.id) === Number(currentUser?.id) && (
              <span className="badge text-bg-light border text-secondary ms-2">You</span>
            )}
          </div>
          <small className="text-muted">{row.email}</small>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <span className={`badge ${row.role === 'admin' ? 'text-bg-warning text-dark' : 'text-bg-info text-dark'}`}>
          {row.role === 'admin' ? 'Admin' : 'User'}
        </span>
      ),
    },
    {
      key: 'is_active',
      header: 'Account Status',
      render: (row) => (
        <span className={`badge ${Number(row.is_active) === 1 ? 'text-bg-success' : 'text-bg-secondary'}`}>
          {Number(row.is_active) === 1 ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'leads_count',
      header: 'Leads',
      render: (row) => <span className="fw-semibold">{row.leads_count ?? 0}</span>,
    },
    {
      key: 'created_at',
      header: 'Created At',
      render: (row) => <span className="small text-muted">{formatDateTime(row.created_at)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-end',
      cellClassName: 'text-end text-nowrap',
      render: (row) => {
        const isSelf = Number(row.id) === Number(currentUser?.id);
        const isActive = Number(row.is_active) === 1;
        return (
          <div className="btn-group btn-group-sm">
            <button
              type="button"
              className="btn btn-outline-secondary"
              title="Edit User"
              onClick={() => openEditModal(row)}
            >
              <i className="bi bi-pencil me-1" />
              Edit
            </button>
            <button
              type="button"
              className={`btn ${isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
              disabled={isSelf}
              title={isSelf ? 'Cannot deactivate your own account' : isActive ? 'Deactivate User' : 'Activate User'}
              onClick={() => setToggleTarget(row)}
            >
              {isActive ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">User Management</h3>
          <p className="text-muted small mb-0">
            Create user accounts, manage roles, and activate or deactivate access.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          <i className="bi bi-person-plus me-1" />
          Add User
        </button>
      </div>

      {flash && (
        <AlertMessage type={flash.type} message={flash.message} onClose={() => setFlash(null)} />
      )}

      <div className="card border-0 shadow-sm mb-3">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-4">
              <label htmlFor="userSearch" className="form-label small fw-semibold text-muted mb-1">
                Search Name or Email
              </label>
              <input
                id="userSearch"
                type="text"
                className="form-control"
                placeholder="Search users..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="col-6 col-md-3">
              <label htmlFor="userRoleFilter" className="form-label small fw-semibold text-muted mb-1">
                Role
              </label>
              <select
                id="userRoleFilter"
                className="form-select"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Roles</option>
                <option value="admin">Admin</option>
                <option value="user">User</option>
              </select>
            </div>
            <div className="col-6 col-md-3">
              <label htmlFor="userActiveFilter" className="form-label small fw-semibold text-muted mb-1">
                Status
              </label>
              <select
                id="userActiveFilter"
                className="form-select"
                value={activeFilter}
                onChange={(e) => {
                  setActiveFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </div>
            <div className="col-12 col-md-2">
              <button
                type="button"
                className="btn btn-outline-secondary w-100"
                onClick={() => {
                  setSearch('');
                  setRoleFilter('');
                  setActiveFilter('');
                  setPage(1);
                }}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={users}
            loading={loading}
            error={error}
            onRetry={fetchUsers}
            emptyTitle="No users found"
            emptyDescription="Try clearing the search or role filters."
          />

          {!loading && !error && pagination && (
            <Pagination
              pagination={pagination}
              onPageChange={setPage}
              onPerPageChange={(nextPerPage) => {
                setPerPage(nextPerPage);
                setPage(1);
              }}
            />
          )}
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {modalOpen && (
        <>
          <div className="modal-backdrop fade show" />
          <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow-lg">
                <div className="modal-header">
                  <h5 className="modal-title fw-semibold">
                    {editingUser ? `Edit User — ${editingUser.name}` : 'Add New User'}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                  />
                </div>
                <form onSubmit={handleSaveUser} noValidate>
                  <div className="modal-body">
                    <AlertMessage
                      type="danger"
                      message={modalError}
                      onClose={() => setModalError('')}
                    />

                    <div className="mb-3">
                      <label htmlFor="userName" className="form-label fw-semibold">
                        Name <span className="text-danger">*</span>
                      </label>
                      <input
                        id="userName"
                        type="text"
                        className={`form-control ${formErrors.name ? 'is-invalid' : ''}`}
                        value={formValues.name}
                        onChange={(e) => setFormValues((p) => ({ ...p, name: e.target.value }))}
                      />
                      {formErrors.name && <div className="invalid-feedback">{formErrors.name}</div>}
                    </div>

                    <div className="mb-3">
                      <label htmlFor="userEmail" className="form-label fw-semibold">
                        Email <span className="text-danger">*</span>
                      </label>
                      <input
                        id="userEmail"
                        type="email"
                        className={`form-control ${formErrors.email ? 'is-invalid' : ''}`}
                        value={formValues.email}
                        onChange={(e) => setFormValues((p) => ({ ...p, email: e.target.value }))}
                      />
                      {formErrors.email && <div className="invalid-feedback">{formErrors.email}</div>}
                    </div>

                    <div className="mb-3">
                      <label htmlFor="userPassword" className="form-label fw-semibold">
                        Password {editingUser ? <span className="text-muted fw-normal small">(Leave blank to keep unchanged)</span> : <span className="text-danger">*</span>}
                      </label>
                      <input
                        id="userPassword"
                        type="password"
                        className={`form-control ${formErrors.password ? 'is-invalid' : ''}`}
                        value={formValues.password}
                        onChange={(e) => setFormValues((p) => ({ ...p, password: e.target.value }))}
                        placeholder={editingUser ? '••••••••' : 'Minimum 6 characters'}
                      />
                      {formErrors.password && <div className="invalid-feedback">{formErrors.password}</div>}
                    </div>

                    <div className="row g-3">
                      <div className="col-6">
                        <label htmlFor="userRole" className="form-label fw-semibold">
                          Role <span className="text-danger">*</span>
                        </label>
                        <select
                          id="userRole"
                          className={`form-select ${formErrors.role ? 'is-invalid' : ''}`}
                          value={formValues.role}
                          onChange={(e) => setFormValues((p) => ({ ...p, role: e.target.value }))}
                          disabled={editingUser && Number(editingUser.id) === Number(currentUser?.id)}
                        >
                          <option value="user">User</option>
                          <option value="admin">Admin</option>
                        </select>
                        {formErrors.role && <div className="invalid-feedback">{formErrors.role}</div>}
                      </div>

                      <div className="col-6">
                        <label htmlFor="userActive" className="form-label fw-semibold">
                          Status
                        </label>
                        <select
                          id="userActive"
                          className={`form-select ${formErrors.is_active ? 'is-invalid' : ''}`}
                          value={formValues.is_active}
                          onChange={(e) => setFormValues((p) => ({ ...p, is_active: Number(e.target.value) }))}
                          disabled={editingUser && Number(editingUser.id) === Number(currentUser?.id)}
                        >
                          <option value={1}>Active</option>
                          <option value={0}>Inactive</option>
                        </select>
                        {formErrors.is_active && <div className="invalid-feedback">{formErrors.is_active}</div>}
                      </div>
                    </div>
                  </div>
                  <div className="modal-footer bg-light">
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
                      {editingUser ? 'Update User' : 'Create User'}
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
        title={toggleTarget && Number(toggleTarget.is_active) === 1 ? 'Deactivate User' : 'Activate User'}
        message={
          toggleTarget
            ? Number(toggleTarget.is_active) === 1
              ? `Deactivate "${toggleTarget.name}" (${toggleTarget.email})? They will no longer be able to sign in.`
              : `Activate "${toggleTarget.name}" (${toggleTarget.email})? They will regain access to their account.`
            : ''
        }
        confirmLabel={toggleTarget && Number(toggleTarget.is_active) === 1 ? 'Deactivate' : 'Activate'}
        confirmVariant={toggleTarget && Number(toggleTarget.is_active) === 1 ? 'danger' : 'success'}
        loading={toggling}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}
