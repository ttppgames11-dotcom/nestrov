import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';

export default function LeadImportPage() {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleFileSelect = (file) => {
    setError('');
    setResult(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      setError('Select a valid .csv, .xlsx, or .xls file.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    handleFileSelect(file);
  };

  const handleDownloadTemplate = async (format = 'csv') => {
    setDownloadingFormat(format);
    try {
      const res = await axiosClient.get('/leads/import-template', {
        params: { format },
        responseType: 'blob',
      });
      const mime =
        format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'text/csv;charset=utf-8;';
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: mime }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', `leads_import_template.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(extractApiError(err, 'Unable to download sample template.').message);
    } finally {
      setDownloadingFormat('');
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Choose a CSV or Excel file to import.');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);

    setUploading(true);
    setError('');
    setResult(null);

    try {
      const res = await axiosClient.post('/leads/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data?.data || null);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      const parsed = extractApiError(err, 'Import failed.');
      setError(parsed.errors?.file || parsed.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-4">
        <div>
          <h4 className="mb-1">Import leads</h4>
          <p className="text-muted small mb-0">
            Upload a CSV or Excel (.xlsx / .xls) file with lead records.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary"
            disabled={Boolean(downloadingFormat)}
            onClick={() => handleDownloadTemplate('csv')}
          >
            CSV template
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary"
            disabled={Boolean(downloadingFormat)}
            onClick={() => handleDownloadTemplate('xlsx')}
          >
            Excel template
          </button>
          <Link to="/leads" className="btn btn-outline-secondary">
            Back to leads
          </Link>
        </div>
      </div>

      <AlertMessage type="danger" message={error} onClose={() => setError('')} />

      <div className="row g-4">
        <div className="col-12 col-lg-5">
          <div className="card">
            <div className="card-header">Upload file</div>
            <div className="card-body">
              <form onSubmit={handleUpload}>
                <div
                  className={`dropzone-box p-4 text-center mb-3 ${dragActive ? 'drag-active' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    className="d-none"
                    onChange={(e) => handleFileSelect(e.target.files?.[0])}
                  />
                  {selectedFile ? (
                    <div>
                      <div className="fw-medium text-dark">{selectedFile.name}</div>
                      <small className="text-muted tabular-nums">
                        {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace
                      </small>
                    </div>
                  ) : (
                    <div>
                      <div className="fw-medium text-dark">Drop a .csv or .xlsx file here or click to browse</div>
                      <small className="text-muted">Max 5 MB</small>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-100"
                  disabled={!selectedFile || uploading}
                >
                  {uploading && <span className="spinner-border spinner-border-sm me-2" />}
                  Import leads
                </button>
              </form>

              <hr className="my-4" />
              <div className="fw-medium small mb-2">Required columns</div>
              <ul className="small text-secondary mb-3 ps-3">
                <li><code>name</code> — Lead full name</li>
                <li><code>country_code</code> — Country prefix (e.g. +91)</li>
                <li><code>phone</code> — Phone number digits (6–15 digits)</li>
                <li><code>status</code> — Active status name (e.g. New)</li>
              </ul>

              <div className="fw-medium small mb-2">Optional CRM columns</div>
              <p className="small text-muted mb-0">
                <code>email</code>, <code>company</code>, <code>job_title</code>, <code>priority</code> (low/medium/high),{' '}
                <code>source</code>, <code>deal_value</code>, <code>city</code>, <code>notes</code>
              </p>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-7">
          {!result ? (
            <div className="card h-100">
              <div className="card-body d-flex flex-column justify-content-center align-items-center text-center py-5 text-muted">
                <p className="fw-medium text-dark mb-1">Import summary</p>
                <p className="small mb-0" style={{ maxWidth: '340px' }}>
                  Successful and failed row counts along with row-level validation errors will appear here after upload.
                </p>
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="card-header">Import summary</div>
              <div className="card-body">
                <div className="row g-3 mb-4">
                  <div className="col-4">
                    <div className="border rounded-2 p-3 bg-light">
                      <div className="small text-muted">Total rows</div>
                      <div className="fs-4 fw-semibold tabular-nums">{result.summary?.total_rows ?? 0}</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="border rounded-2 p-3">
                      <div className="small text-success">Imported</div>
                      <div className="fs-4 fw-semibold text-success tabular-nums">{result.summary?.success_count ?? 0}</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="border rounded-2 p-3">
                      <div className="small text-danger">Failed</div>
                      <div className="fs-4 fw-semibold text-danger tabular-nums">{result.summary?.failed_count ?? 0}</div>
                    </div>
                  </div>
                </div>

                {result.errors && result.errors.length > 0 ? (
                  <div>
                    <div className="fw-medium text-danger small mb-2">
                      Failed rows ({result.errors.length})
                    </div>
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered align-middle mb-0">
                        <thead>
                          <tr>
                            <th>Row</th>
                            <th>Name</th>
                            <th>Phone</th>
                            <th>Status</th>
                            <th>Errors</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.errors.map((errRow, idx) => (
                            <tr key={`${errRow.row}-${idx}`}>
                              <td className="fw-medium tabular-nums">{errRow.row}</td>
                              <td className="small">{errRow.data?.name || '—'}</td>
                              <td className="small tabular-nums">
                                {errRow.data?.country_code} {errRow.data?.phone}
                              </td>
                              <td className="small">{errRow.data?.status || '—'}</td>
                              <td className="small text-danger">
                                <ul className="mb-0 ps-3">
                                  {errRow.errors.map((msg, mIdx) => (
                                    <li key={mIdx}>{msg}</li>
                                  ))}
                                </ul>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <AlertMessage
                    type="success"
                    message="All rows passed validation and were imported."
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
