import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient, { extractApiError } from '../api/axiosClient';
import AlertMessage from '../components/AlertMessage';

export default function LeadImportPage() {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleFileSelect = (file) => {
    setError('');
    setResult(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a valid .csv file.');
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

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const res = await axiosClient.get('/leads/import-template', { responseType: 'blob' });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', 'leads_import_template.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(extractApiError(err, 'Unable to download sample CSV template.').message);
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please choose a CSV file to import.');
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
          <h3 className="fw-bold mb-1">Import Leads (CSV)</h3>
          <p className="text-muted small mb-0">
            Bulk-upload leads with column validation, duplicate phone detection, and row-level error reporting.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-primary"
            disabled={downloadingTemplate}
            onClick={handleDownloadTemplate}
          >
            <i className="bi bi-file-earmark-arrow-down me-1" />
            Sample CSV Template
          </button>
          <Link to="/leads" className="btn btn-outline-secondary">
            <i className="bi bi-arrow-left me-1" />
            Back to Leads
          </Link>
        </div>
      </div>

      <AlertMessage type="danger" message={error} onClose={() => setError('')} />

      <div className="row g-4">
        <div className="col-12 col-lg-5">
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3 fw-bold">
              <i className="bi bi-cloud-upload me-2 text-primary" />
              Upload CSV File
            </div>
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
                    accept=".csv,text/csv"
                    className="d-none"
                    onChange={(e) => handleFileSelect(e.target.files?.[0])}
                  />
                  <i className="bi bi-filetype-csv fs-1 text-primary d-block mb-2" />
                  {selectedFile ? (
                    <div>
                      <div className="fw-semibold text-dark">{selectedFile.name}</div>
                      <small className="text-muted">
                        {(selectedFile.size / 1024).toFixed(1)} KB • Click to replace
                      </small>
                    </div>
                  ) : (
                    <div>
                      <div className="fw-semibold text-dark">Drop your CSV file here or click to browse</div>
                      <small className="text-muted">Maximum file size: 5 MB (.csv only)</small>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-100"
                  disabled={!selectedFile || uploading}
                >
                  {uploading && <span className="spinner-border spinner-border-sm me-2" />}
                  <i className="bi bi-upload me-1" />
                  Process &amp; Import CSV
                </button>
              </form>

              <hr className="my-4" />
              <h6 className="fw-semibold small text-uppercase text-muted mb-2">Required CSV Columns</h6>
              <ul className="small text-secondary mb-0 ps-3">
                <li><code>name</code> — Lead full name (2–150 characters)</li>
                <li><code>country_code</code> — Consistent prefix like <code>+91</code> or <code>+1</code></li>
                <li><code>phone</code> — Text phone number (6–15 digits)</li>
                <li><code>status</code> — Must match an active status name (e.g., <code>New</code>, <code>Contacted</code>)</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-7">
          {!result ? (
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body d-flex flex-column justify-content-center align-items-center text-center py-5 text-muted">
                <i className="bi bi-clipboard-data fs-1 mb-2" />
                <h6 className="fw-semibold text-dark">Import Summary &amp; Error Report</h6>
                <p className="small mb-0" style={{ maxWidth: '380px' }}>
                  Upload a CSV file to see the count of imported rows, failed rows, and exact row-level error details.
                </p>
              </div>
            </div>
          ) : (
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white py-3 fw-bold">
                <i className="bi bi-check2-square me-2 text-primary" />
                Import Results
              </div>
              <div className="card-body">
                <div className="row g-3 mb-4">
                  <div className="col-4">
                    <div className="border rounded-3 p-3 text-center bg-light">
                      <div className="small text-muted">Total Rows</div>
                      <div className="fs-3 fw-bold">{result.summary?.total_rows ?? 0}</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="border rounded-3 p-3 text-center bg-success bg-opacity-10 border-success border-opacity-25">
                      <div className="small text-success fw-semibold">Successful</div>
                      <div className="fs-3 fw-bold text-success">{result.summary?.success_count ?? 0}</div>
                    </div>
                  </div>
                  <div className="col-4">
                    <div className="border rounded-3 p-3 text-center bg-danger bg-opacity-10 border-danger border-opacity-25">
                      <div className="small text-danger fw-semibold">Failed</div>
                      <div className="fs-3 fw-bold text-danger">{result.summary?.failed_count ?? 0}</div>
                    </div>
                  </div>
                </div>

                {result.errors && result.errors.length > 0 ? (
                  <div>
                    <h6 className="fw-semibold text-danger mb-2">
                      <i className="bi bi-exclamation-triangle me-1" />
                      Row-Level Errors ({result.errors.length})
                    </h6>
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Row #</th>
                            <th>Name</th>
                            <th>Phone</th>
                            <th>Status</th>
                            <th>Errors</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.errors.map((errRow, idx) => (
                            <tr key={`${errRow.row}-${idx}`}>
                              <td className="fw-semibold">{errRow.row}</td>
                              <td className="small">{errRow.data?.name || '—'}</td>
                              <td className="small font-monospace">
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
                    message="All rows in your CSV were validated and imported cleanly without errors!"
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
