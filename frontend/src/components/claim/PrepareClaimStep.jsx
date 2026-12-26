import { useEffect, useState } from 'react';
import {
  FileText,
  Mail,
  Copy,
  Check,
  Printer,
  RotateCw,
  ArrowLeft,
  AlertCircle,
  Loader2,
  AlertTriangle,
  Download,
  ExternalLink,
  ShieldQuestion,
} from 'lucide-react';
import { useClaim } from '../../context/ClaimContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../services/api';
import { buildGmailComposeUrl, buildMailtoLaunch, downloadEmlDraft } from '../../utils/emailUtils';
import { copyToClipboard, formatReportAsText, isSafeExternalUrl } from '../../utils/formatters';

const EMAIL_PURPOSES = [
  { value: 'warranty_claim', label: 'Warranty Claim Request' },
  { value: 'warranty_clarification', label: 'Warranty Terms Clarification' },
  { value: 'inspection_request', label: 'Authorised Inspection Request' },
  { value: 'rejection_followup', label: 'Rejection Clarification Follow-Up' },
];

export function PrepareClaimStep() {
  const {
    assessment,
    report,
    fetchReport,
    emailDraft,
    setEmailDraft,
    generateEmailDraft,
    rejectionResult,
    runRejectionAssist,
    loading,
    error,
    setStep,
  } = useClaim();
  const { resolved } = useTheme();

  const [activeTab, setActiveTab] = useState('report'); // report | email | rejection
  const [copiedKey, setCopiedKey] = useState(null);
  const [mailtoNotice, setMailtoNotice] = useState('');
  const [rejectionText, setRejectionText] = useState('');
  const [rejectionDate, setRejectionDate] = useState('');

  useEffect(() => {
    if (assessment && !report && !loading.report) {
      fetchReport();
    }
  }, [assessment, report, loading.report, fetchReport]);

  const handleCopy = async (key, text) => {
    try {
      await copyToClipboard(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // ignore
    }
  };

  const handleGenerateEmail = async () => {
    await generateEmailDraft({
      purpose: emailDraft.purpose,
      recipient: emailDraft.recipient,
    });
  };

  const handleRejectionSubmit = async (e) => {
    e.preventDefault();
    if (rejectionText.trim().length < 10) return;
    await runRejectionAssist({
      rejectionReason: rejectionText.trim(),
      manufacturerResponseDate: rejectionDate || null,
    });
  };

  if (!assessment) {
    return (
      <div className="card stack-md">
        <p className="text-muted">Complete the warranty assessment before preparing claim documents.</p>
        <div>
          <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
            Go to Describe Issue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-md">
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="tabs" role="tablist" aria-label="Claim document sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'report'}
            className={`tab-btn ${activeTab === 'report' ? 'active' : ''}`}
            onClick={() => setActiveTab('report')}
          >
            <FileText size={14} style={{ marginRight: 6, verticalAlign: -2 }} aria-hidden="true" />
            Claim Report
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'email'}
            className={`tab-btn ${activeTab === 'email' ? 'active' : ''}`}
            onClick={() => setActiveTab('email')}
          >
            <Mail size={14} style={{ marginRight: 6, verticalAlign: -2 }} aria-hidden="true" />
            Email Draft
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rejection'}
            className={`tab-btn ${activeTab === 'rejection' ? 'active' : ''}`}
            onClick={() => setActiveTab('rejection')}
          >
            <ShieldQuestion size={14} style={{ marginRight: 6, verticalAlign: -2 }} aria-hidden="true" />
            Rejection Assist
          </button>
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(5)}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Assessment</span>
        </button>
      </div>

      {/* CLAIM REPORT TAB */}
      {activeTab === 'report' && (
        <div className="stack-md">
          {error?.scope === 'report' && (
            <div className="alert alert-error no-print" role="alert">
              <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">
                {error.message}{' '}
                <button type="button" className="btn btn-secondary btn-sm" style={{ marginLeft: 8 }} onClick={fetchReport}>
                  Retry
                </button>
              </div>
            </div>
          )}

          {loading.report && !report ? (
            <div className="card loading-card">
              <div className="spinner" aria-hidden="true" />
              <p className="text-muted">Generating structured claim report...</p>
            </div>
          ) : report ? (
            <>
              <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleCopy('report', formatReportAsText(report))}
                >
                  {copiedKey === 'report' ? <Check size={15} color="var(--success)" /> : <Copy size={15} />}
                  <span>{copiedKey === 'report' ? 'Report Copied' : 'Copy Text'}</span>
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                  <Printer size={15} aria-hidden="true" />
                  <span>Print View</span>
                </button>
                <a href={api.getReportPdfUrl(assessment.claim_id, resolved)} className="btn btn-primary btn-sm" download>
                  <Download size={15} aria-hidden="true" />
                  <span>Download Warranty Claim Report PDF</span>
                </a>
              </div>

              <article className="report-doc" aria-label="Structured warranty claim report">
                <div className="report-header">
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--report-muted)' }}>
                      ClaimPilot AI · Warranty Claim Assessment Report
                    </div>
                    <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>
                      {report.product_details?.product_name || 'Product Warranty Claim'}
                    </h2>
                    {report.is_demo && <span className="badge badge-warning mt-2">DEMO MODE — Synthetic Fixture</span>}
                    {!report.is_demo && report.is_synthetic_sample && (
                      <span className="badge badge-neutral mt-2">Synthetic Sample Input · Live AI Investigation</span>
                    )}
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 13 }}>
                    <div><strong>Reference:</strong> <span className="font-mono">{report.claim_reference}</span></div>
                    <div><strong>Generated:</strong> {report.report_generated_date}</div>
                  </div>
                </div>

                <div className="report-section">
                  <h3>1. Product &amp; Purchase Details</h3>
                  <div className="kv-grid">
                    <div className="kv-item"><strong>Product Name</strong>{report.product_details?.product_name || 'Not confirmed'}</div>
                    <div className="kv-item"><strong>Brand / Manufacturer</strong>{report.product_details?.manufacturer || report.product_details?.brand || 'Not confirmed'}</div>
                    <div className="kv-item"><strong>Model Number</strong>{report.product_details?.model_number || 'Not confirmed'}</div>
                    <div className="kv-item"><strong>Serial / IMEI</strong>{report.product_details?.serial_number || 'Not provided'}</div>
                    <div className="kv-item"><strong>Purchase Date</strong>{report.purchase_information?.purchase_date || 'Not confirmed'}</div>
                    <div className="kv-item">
                      <strong>Purchase Price</strong>
                      {report.purchase_information?.purchase_price != null
                        ? `${report.purchase_information.currency ? report.purchase_information.currency + ' ' : ''}${report.purchase_information.purchase_price}`
                        : 'Not confirmed'}
                    </div>
                    <div className="kv-item"><strong>Seller</strong>{report.purchase_information?.seller_name || 'Not confirmed'}</div>
                    <div className="kv-item"><strong>Invoice Number</strong>{report.invoice_information?.invoice_number || 'Not confirmed'}</div>
                  </div>
                </div>

                <div className="report-section">
                  <h3>2. Reported Issue &amp; Warranty Status</h3>
                  <p style={{ fontSize: 14, marginBottom: 10 }}>{report.reported_issue?.description}</p>
                  <div className="kv-grid">
                    <div className="kv-item"><strong>Warranty Window</strong>{report.warranty_validity?.status}{report.warranty_validity?.is_provisional ? ' (Provisional)' : ''}</div>
                    <div className="kv-item"><strong>Dates</strong>{report.warranty_validity?.start_date || 'Unknown'} → {report.warranty_validity?.end_date || 'Unknown'}</div>
                    <div className="kv-item"><strong>Preliminary Assessment</strong>{report.preliminary_eligibility?.status}</div>
                    <div className="kv-item"><strong>Summary</strong>{report.preliminary_eligibility?.summary}</div>
                  </div>
                </div>

                <div className="report-section">
                  <h3>3. Reasoning &amp; Citations</h3>
                  <p className="text-muted text-sm" style={{ lineHeight: 1.6 }}>{report.preliminary_eligibility?.reasoning}</p>
                  {report.source_urls?.length > 0 && (
                    <ul style={{ paddingLeft: 18, fontSize: 13, marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {report.source_urls.map((s) => (
                        <li key={s.source_id}>
                          <strong>[{s.citation_index}] {s.title}</strong> ({s.verification_status}) —{' '}
                          {isSafeExternalUrl(s.url) ? (
                            <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>{s.url}</a>
                          ) : s.url}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="alert alert-info">
                  <AlertTriangle size={16} className="alert-icon" aria-hidden="true" />
                  <div className="alert-content text-sm"><strong>Qualification:</strong> {report.disclaimer}</div>
                </div>
              </article>
            </>
          ) : null}
        </div>
      )}

      {/* EMAIL DRAFT TAB */}
      {activeTab === 'email' && (
        <div className="card stack-md">
          <div>
            <h2 className="card-title">Claim email draft generator</h2>
            <p className="card-subtitle">
              Generate a polite, factual email grounded in your verified assessment. Edits are preserved unless you click Regenerate Draft.
            </p>
          </div>

          <div className="alert alert-info">
            <AlertTriangle size={18} className="alert-icon" aria-hidden="true" />
            <div className="alert-content">
              <strong>ClaimPilot prepares your email draft. You remain responsible for reviewing and sending it.</strong>
            </div>
          </div>

          {error?.scope === 'email' && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
              <div className="alert-content">{error.message}</div>
            </div>
          )}

          <div className="form-grid">
            <label className="field">
              <span className="field-label">Email purpose</span>
              <select
                className="select"
                value={emailDraft.purpose}
                onChange={(e) => setEmailDraft((prev) => ({ ...prev, purpose: e.target.value }))}
              >
                {EMAIL_PURPOSES.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Recipient email (optional)</span>
              <input
                type="email"
                className="input"
                value={emailDraft.recipient}
                onChange={(e) => setEmailDraft((prev) => ({ ...prev, recipient: e.target.value }))}
                placeholder="Paste verified official support email"
              />
            </label>
          </div>

          <div className="inline-actions">
            <button type="button" className="btn btn-primary" onClick={handleGenerateEmail} disabled={loading.email}>
              {loading.email ? (
                <>
                  <Loader2 size={16} style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />
                  <span>Generating Draft...</span>
                </>
              ) : (
                <>
                  <RotateCw size={15} aria-hidden="true" />
                  <span>{emailDraft.generated ? 'Regenerate Draft' : 'Generate Email Draft'}</span>
                </>
              )}
            </button>
            {emailDraft.generated && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    const launch = buildMailtoLaunch({
                      recipient: emailDraft.recipient,
                      subject: emailDraft.subject,
                      body: emailDraft.body,
                    });
                    if (!launch.recipientValid) {
                      setMailtoNotice('The recipient email format looks invalid. Clear or fix it before opening your mail client.');
                      return;
                    }
                    if (launch.isTooLong) {
                      setMailtoNotice('This draft is too long for a mailto link, so only the recipient and subject were pre-filled. Use "Copy Complete Email", "Download .eml Draft", or Gmail Compose below.');
                    } else {
                      setMailtoNotice('Opening your default mail app. Remember to manually attach your downloaded Warranty Claim Report PDF before sending.');
                    }
                    window.location.href = launch.url;
                  }}
                >
                  <Mail size={15} aria-hidden="true" />
                  <span>Open Mail Client</span>
                </button>
                <a
                  href={buildGmailComposeUrl({
                    recipient: emailDraft.recipient,
                    subject: emailDraft.subject,
                    body: emailDraft.body,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  <span>Open Gmail Compose</span>
                </a>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    downloadEmlDraft({
                      recipient: emailDraft.recipient,
                      subject: emailDraft.subject,
                      body: emailDraft.body,
                      filename: `Claim_Email_${assessment.claim_reference || 'draft'}.eml`,
                    })
                  }
                >
                  <Download size={15} aria-hidden="true" />
                  <span>Download .eml Draft</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleCopy('full-email', `Subject: ${emailDraft.subject}\n\n${emailDraft.body}`)}
                >
                  {copiedKey === 'full-email' ? <Check size={15} color="var(--success)" /> : <Copy size={15} />}
                  <span>{copiedKey === 'full-email' ? 'Copied Full Email' : 'Copy Email'}</span>
                </button>
              </>
            )}
          </div>

          {mailtoNotice && (
            <div className="alert alert-info" role="status">
              <AlertTriangle size={16} className="alert-icon" aria-hidden="true" />
              <div className="alert-content text-sm">{mailtoNotice}</div>
            </div>
          )}

          {emailDraft.generated && (
            <>
              {emailDraft.recipient && (
                <div className="inline-actions" style={{ justifyContent: 'space-between', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--surface-subtle)' }}>
                  <span className="text-sm"><strong>Recipient:</strong> {emailDraft.recipient}</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCopy('recipient', emailDraft.recipient)}>
                    {copiedKey === 'recipient' ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                    <span>{copiedKey === 'recipient' ? 'Copied' : 'Copy Recipient'}</span>
                  </button>
                </div>
              )}
              <div className="text-sm text-muted">
                Note: Browser mail links cannot attach files automatically. Please manually attach your downloaded Warranty Claim Report PDF (and invoice/photos) before sending.
              </div>
              <label className="field">
                <span className="field-label">
                  <span>Subject</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCopy('subject', emailDraft.subject)}>
                    {copiedKey === 'subject' ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                    <span>{copiedKey === 'subject' ? 'Copied' : 'Copy Subject'}</span>
                  </button>
                </span>
                <input
                  type="text"
                  className="input"
                  value={emailDraft.subject}
                  onChange={(e) => setEmailDraft((prev) => ({ ...prev, subject: e.target.value }))}
                />
              </label>

              <label className="field">
                <span className="field-label">
                  <span>Email body</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCopy('body', emailDraft.body)}>
                    {copiedKey === 'body' ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                    <span>{copiedKey === 'body' ? 'Email Copied' : 'Copy Body'}</span>
                  </button>
                </span>
                <textarea
                  className="textarea font-mono"
                  style={{ minHeight: 320, fontSize: 13, lineHeight: 1.6 }}
                  value={emailDraft.body}
                  onChange={(e) => setEmailDraft((prev) => ({ ...prev, body: e.target.value }))}
                />
              </label>

              {emailDraft.warnings?.length > 0 && (
                <div className="card-subtle">
                  <strong className="text-sm">Before sending:</strong>
                  <ul style={{ paddingLeft: 18, marginTop: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
                    {emailDraft.warnings.map((w, idx) => <li key={idx}>{w}</li>)}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* REJECTION ASSISTANCE TAB */}
      {activeTab === 'rejection' && (
        <div className="card stack-md">
          <div>
            <h2 className="card-title">Claim rejection assistance</h2>
            <p className="card-subtitle">
              Received a rejection or unclear reply from the manufacturer? Paste it below to compare it objectively against retrieved evidence and draft a polite clarification request.
            </p>
          </div>

          <form className="stack-md" onSubmit={handleRejectionSubmit}>
            <label className="field">
              <span className="field-label">Manufacturer rejection reason or correspondence *</span>
              <textarea
                className="textarea"
                rows={4}
                required
                minLength={10}
                value={rejectionText}
                onChange={(e) => setRejectionText(e.target.value)}
                placeholder="Paste the exact reason from your service job sheet or rejection email..."
              />
            </label>
            <label className="field" style={{ maxWidth: 260 }}>
              <span className="field-label">Response date (optional)</span>
              <input
                type="date"
                className="input"
                value={rejectionDate}
                onChange={(e) => setRejectionDate(e.target.value)}
              />
            </label>
            {error?.scope === 'rejection' && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
                <div className="alert-content">{error.message}</div>
              </div>
            )}
            <div>
              <button type="submit" className="btn btn-primary" disabled={loading.rejection}>
                {loading.rejection ? 'Analyzing rejection...' : 'Analyze Rejection & Draft Follow-Up'}
              </button>
            </div>
          </form>

          {rejectionResult && (
            <div className="stack-md mt-2">
              <div className="card-subtle">
                <strong className="text-sm">Rejection summary</strong>
                <p className="text-sm mt-2">{rejectionResult.summary}</p>
                <strong className="text-sm mt-3" style={{ display: 'block' }}>Comparison against retrieved policy evidence</strong>
                <p className="text-muted text-sm mt-2">{rejectionResult.policy_comparison}</p>
              </div>

              <div className="workspace-grid">
                <div className="card-subtle">
                  <strong className="text-sm">Missing / helpful evidence</strong>
                  <ul className="text-sm text-muted mt-2" style={{ paddingLeft: 18 }}>
                    {rejectionResult.missing_evidence.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </div>
                <div className="card-subtle">
                  <strong className="text-sm">Clarification questions to ask</strong>
                  <ul className="text-sm text-muted mt-2" style={{ paddingLeft: 18 }}>
                    {rejectionResult.clarification_questions.map((q, i) => <li key={i}>{q}</li>)}
                  </ul>
                </div>
              </div>

              <div className="card-subtle stack-sm">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong className="text-sm">Suggested follow-up email</strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopy('rej-email', `Subject: ${rejectionResult.followup_email_subject}\n\n${rejectionResult.followup_email_body}`)}
                  >
                    {copiedKey === 'rej-email' ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                    <span>{copiedKey === 'rej-email' ? 'Copied' : 'Copy Follow-Up Email'}</span>
                  </button>
                </div>
                <div className="text-sm"><strong>Subject:</strong> {rejectionResult.followup_email_subject}</div>
                <pre className="font-mono text-sm" style={{ whiteSpace: 'pre-wrap', background: 'var(--surface)', padding: 12, borderRadius: 10, border: '1px solid var(--border)', margin: 0 }}>
                  {rejectionResult.followup_email_body}
                </pre>
              </div>

              <div className="alert alert-warning">
                <AlertTriangle size={16} className="alert-icon" aria-hidden="true" />
                <div className="alert-content text-sm">{rejectionResult.disclaimer}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
