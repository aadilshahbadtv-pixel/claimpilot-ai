import { useEffect, useRef, useState } from 'react';
import {
  UploadCloud,
  FileText,
  X,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  FlaskConical,
  Loader2,
  Sparkles,
  Download,
} from 'lucide-react';
import { useClaim } from '../../context/ClaimContext';
import { api } from '../../services/api';
import { formatBytes, validateInvoiceFileClient } from '../../utils/formatters';

export function InvoiceUploadStep() {
  const {
    uploadedFile,
    setUploadedFile,
    extractInvoice,
    loadSampleLiveClaim,
    loadDemoClaim,
    loading,
    error,
    setError,
    health,
    claimId,
    setStep,
  } = useClaim();

  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  useEffect(() => {
    if (!uploadedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(uploadedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [uploadedFile]);

  const handleSelectedFile = (file) => {
    setError(null);
    const validationError = validateInvoiceFileClient(file);
    if (validationError) {
      setLocalError(validationError);
      return;
    }
    setLocalError(null);
    setUploadedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) handleSelectedFile(files[0]);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleSelectedFile(file);
    e.target.value = '';
  };

  const handleRemove = () => {
    setUploadedFile(null);
    setLocalError(null);
    setError(null);
  };

  const isImage = uploadedFile && uploadedFile.type.startsWith('image/');
  const isPdf = uploadedFile && uploadedFile.type === 'application/pdf';
  const displayedError = localError || (error?.scope === 'upload' ? error.message : null);
  const liveReady = health.status === 'connected' && health.services_ready && !health.demo_mode;

  return (
    <div className="card stack-md">
      <div>
        <h2 className="card-title">Upload your purchase invoice</h2>
        <p className="card-subtitle">
          Provide your invoice (PDF, JPG, JPEG, or PNG · max 10 MB), then describe the issue and launch the autonomous warranty agent.
        </p>
      </div>

      <div className="alert alert-info">
        <ShieldCheck size={18} className="alert-icon" color="#16834B" aria-hidden="true" />
        <div className="alert-content">
          <div className="alert-title">Privacy &amp; AI processing notice</div>
          <div>
            Uploaded invoices are processed in memory by Google Gemini strictly to extract warranty-relevant facts.
            Raw files are not permanently stored, and personal identifiers are never sent to web search.
          </div>
        </div>
      </div>

      {displayedError && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
          <div className="alert-content">
            <div className="alert-title">Could not process invoice</div>
            <div>{displayedError}</div>
          </div>
        </div>
      )}

      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Upload invoice file area. Press Enter or Space to browse files."
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          onChange={handleFileChange}
          hidden
        />
        <div className="dropzone-icon" aria-hidden="true">
          <UploadCloud size={26} />
        </div>
        <div className="dropzone-title">
          {dragging ? 'Drop your invoice here' : 'Drag and drop your invoice here'}
        </div>
        <p className="dropzone-hint">
          Supported formats: PDF, JPG, JPEG, PNG · Maximum size: 10 MB
        </p>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={(e) => {
            e.stopPropagation();
            fileInputRef.current?.click();
          }}
        >
          Browse Files
        </button>
      </div>

      {uploadedFile && (
        <div>
          <div className="file-preview-card">
            <div className="file-thumb">
              {isImage && previewUrl ? (
                <img src={previewUrl} alt="Selected invoice preview" />
              ) : (
                <FileText size={32} color="#161815" aria-hidden="true" />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5, wordBreak: 'break-word' }}>
                {uploadedFile.name}
              </div>
              <div className="text-muted text-sm mt-2">
                {formatBytes(uploadedFile.size)} · {uploadedFile.type || 'Invoice document'}
              </div>
            </div>
            <div className="inline-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading.upload}
              >
                Replace
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleRemove}
                disabled={loading.upload}
                aria-label="Remove selected file"
              >
                <X size={15} aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>
          {isPdf && previewUrl && (
            <iframe src={previewUrl} title="PDF invoice preview" className="pdf-embed" />
          )}
        </div>
      )}

      {/* Synthetic sample invoice for LIVE AI testing */}
      {liveReady && (
        <div
          className="card-subtle"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
            background: '#F4FBE4',
            borderColor: '#C7E092',
          }}
        >
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 0, flex: 1 }}>
            <Sparkles size={18} color="#16834B" aria-hidden="true" style={{ flexShrink: 0 }} />
            <div className="text-sm" style={{ color: '#161815' }}>
              <strong>Live AI sample claim:</strong> Test real Gemini extraction and live Tavily research using a visibly labelled <em>synthetic</em> Samsung Galaxy S24 invoice PDF.
            </div>
          </div>
          <div className="inline-actions">
            <a
              href={api.getSampleInvoicePdfUrl()}
              className="btn btn-secondary btn-sm"
              download
            >
              <Download size={14} aria-hidden="true" />
              <span>Download PDF</span>
            </a>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={loadSampleLiveClaim}
              disabled={loading.upload}
            >
              {loading.upload ? 'Extracting...' : 'Run Sample (Live AI)'}
            </button>
          </div>
        </div>
      )}

      {/* Offline Demo Mode button strictly when backend explicitly enables DEMO_MODE */}
      {health.status === 'connected' && health.demo_mode && (
        <div
          className="card-subtle"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
            background: '#FFFBEB',
            borderColor: '#FDE68A',
          }}
        >
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <FlaskConical size={18} color="#B45309" aria-hidden="true" />
            <div className="text-sm" style={{ color: '#92400E' }}>
              <strong>Offline DEMO MODE active:</strong> Load a synthetic fixture without external API calls.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadDemoClaim}
            disabled={loading.upload}
          >
            Load Offline Demo Fixture
          </button>
        </div>
      )}

      <div className="actions-bar">
        <div>
          {claimId && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStep(2)}
              disabled={loading.upload}
            >
              Return to Extracted Details
            </button>
          )}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={!uploadedFile || loading.upload || health.status === 'disconnected'}
          onClick={() => extractInvoice(uploadedFile)}
        >
          {loading.upload ? (
            <>
              <Loader2 size={17} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
              <span>Extracting Invoice Details...</span>
            </>
          ) : (
            <>
              <span>Extract Invoice Details</span>
              <ArrowRight size={17} aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
