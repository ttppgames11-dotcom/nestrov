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
    email: '',
    company: '',
    job_title: '',
    country_code: '+91',
    phone: '',
    status_id: '',
    priority: 'medium',
    source: '',
    deal_value: '',
    city: '',
    notes: '',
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
            setLoadError('Lead not found.');
            return;
          }

          if (lead.status_id && !availableStatuses.some((s) => Number(s.id) === Number(lead.status_id))) {
            availableStatuses = [
              ...availableStatuses,
              {
                id: lead.status_id,
                name: lead.status_name || 'Current status',
                is_active: 0,
              },
            ];
          }

          setInitialValues({
            name: lead.name || '',
            email: lead.email || '',
            company: lead.company || '',
            job_title: lead.job_title || '',
            country_code: lead.country_code || '+91',
            phone: lead.phone || '',
            status_id: String(lead.status_id),
            priority: lead.priority || 'medium',
            source: lead.source || '',
            deal_value: lead.deal_value !== null && lead.deal_value !== undefined ? String(lead.deal_value) : '',
            city: lead.city || '',
            notes: lead.notes || '',
          });
        }

        setStatuses(availableStatuses);
      } catch (err) {
        if (!active) return;
        setLoadError(extractApiError(err, 'Failed to load form data.').message);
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
          state: { flash: { type: 'success', message: 'Lead updated.' } },
        });
      } else {
        const res = await axiosClient.post('/leads', payload);
        const createdId = res.data?.data?.lead?.id;
        navigate(createdId ? `/leads/${createdId}` : '/leads', {
          state: { flash: { type: 'success', message: 'Lead created.' } },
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
                  <Link to={`/leads/${id}`}>#{id}</Link>
                </li>
              )}
              <li className="breadcrumb-item active">{isEdit ? 'Edit' : 'New'}</li>
            </ol>
          </nav>
          <h4 className="mb-0">{isEdit ? `Edit lead #${id}` : 'New lead'}</h4>
        </div>
        <Link to={isEdit ? `/leads/${id}` : '/leads'} className="btn btn-outline-secondary btn-sm">
          Back
        </Link>
      </div>

      {loading ? (
        <div className="card">
          <div className="card-body text-center py-5">
            <div className="spinner-border spinner-border-sm text-secondary" role="status" />
            <p className="text-muted small mt-2 mb-0">Loading</p>
          </div>
        </div>
      ) : loadError ? (
        <div className="card">
          <div className="card-body text-center py-5">
            <p className="text-danger mb-3">{loadError}</p>
            <Link to="/leads" className="btn btn-primary btn-sm">
              Back to leads
            </Link>
          </div>
        </div>
      ) : (
        <div className="row justify-content-center">
          <div className="col-12 col-xl-9">
            <div className="card">
              <div className="card-header">Lead details</div>
              <div className="card-body">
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
                  submitLabel={isEdit ? 'Save changes' : 'Create lead'}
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
