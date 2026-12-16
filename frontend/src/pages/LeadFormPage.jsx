import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';
import LeadForm from '../components/LeadForm';

export default function LeadFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [statuses, setStatuses] = useState([]);
  const [initialValues, setInitialValues] = useState({
    name: '',
    country_code: '+91',
    phone: '',
    status_id: '',
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [alertError, setAlertError] = useState('');
  const [backendErrors, setBackendErrors] = useState({});

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      setLoading(true);
      setLoadError('');

      try {
        const statusReq = axiosClient.get('/statuses', { params: { active: 1 } });
        const leadReq = isEdit ? axiosClient.get(`/leads/${id}`) : Promise.resolve(null);

        const [statusRes, leadRes] = await Promise.all([statusReq, leadReq]);
        if (!active) return;

        let availableStatuses = statusRes.data?.data?.statuses || [];

        if (isEdit && leadRes) {
          const lead = leadRes.data?.data?.lead;
          if (!lead) {
            setLoadError('Lead record not found.');
            return;
          }

          // Preserve lead's current status in dropdown if it was deactivated later
          if (lead.status_id && !availableStatuses.some((s) => Number(s.id) === Number(lead.status_id))) {
            availableStatuses = [
              ...availableStatuses,
              {
                id: lead.status_id,
                name: lead.status_name || 'Current Status',
                is_active: 0,
              },
            ];
          }

          setInitialValues({
            name: lead.name,
            country_code: lead.country_code,
            phone: lead.phone,
            status_id: String(lead.status_id),
          });
        }

        setStatuses(availableStatuses);
      } catch (err) {
        if (!active) return;
        const parsed = extractApiError(err, 'Failed to load form data.');
        setLoadError(parsed.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setAlertError('');
    setBackendErrors({});

    try {
      if (isEdit) {
        await axiosClient.put(`/leads/${id}`, payload);
        navigate(`/leads/${id}`, {
          state: { flash: { type: 'success', message: 'Lead updated successfully.' } },
        });
      } else {
        const res = await axiosClient.post('/leads', payload);
        const createdId = res.data?.data?.lead?.id;
        navigate(createdId ? `/leads/${createdId}` : '/leads', {
          state: { flash: { type: 'success', message: 'Lead created successfully.' } },
        });
      }
    } catch (err) {
      const parsed = extractApiError(err, 'Failed to save lead.');
      setAlertError(parsed.message);
      setBackendErrors(parsed.errors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between mb-4">
        <div>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb small mb-1">
              <li className="breadcrumb-item">
                <Link to="/leads">Leads</Link>
              </li>
              {isEdit && (
                <li className="breadcrumb-item">
                  <Link to={`/leads/${id}`}>Lead #{id}</Link>
                </li>
              )}
              <li className="breadcrumb-item active">{isEdit ? 'Edit Lead' : 'Add Lead'}</li>
            </ol>
          </nav>
          <h3 className="fw-bold mb-0">{isEdit ? `Edit Lead #${id}` : 'Add New Lead'}</h3>
        </div>
        <Link to={isEdit ? `/leads/${id}` : '/leads'} className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-arrow-left me-1" />
          Back
        </Link>
      </div>

      {loading ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <div className="spinner-border text-primary" role="status" />
            <p className="text-muted small mt-2 mb-0">Loading form...</p>
          </div>
        </div>
      ) : loadError ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <i className="bi bi-shield-exclamation text-danger fs-1 d-block mb-2" />
            <h5 className="fw-semibold">{loadError}</h5>
            <Link to="/leads" className="btn btn-primary btn-sm mt-3">
              Return to Leads
            </Link>
          </div>
        </div>
      ) : (
        <div className="row justify-content-center">
          <div className="col-12 col-lg-8">
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white py-3 fw-semibold">
                <i className={`bi ${isEdit ? 'bi-pencil-square' : 'bi-person-plus'} me-2 text-primary`} />
                Lead Information
              </div>
              <div className="card-body p-4">
                <AlertMessage
                  type="danger"
                  message={alertError}
                  onClose={() => setAlertError('')}
                />
                <LeadForm
                  initialValues={initialValues}
                  statuses={statuses}
                  backendErrors={backendErrors}
                  submitting={submitting}
                  submitLabel={isEdit ? 'Update Lead' : 'Create Lead'}
                  onSubmit={handleSubmit}
                  onCancel={() => navigate(isEdit ? `/leads/${id}` : '/leads')}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
