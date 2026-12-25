import { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
  Calendar,
  FileText,
  Globe,
  Sparkles,
  HelpCircle,
  ShieldAlert,
  CheckSquare,
  GitBranch,
  Download,
  ChevronDown,
  ChevronUp,
  Headphones,
} from 'lucide-react';
import { useClaim } from '../../context/ClaimContext';
import { api } from '../../services/api';
import { isSafeExternalUrl } from '../../utils/formatters';

function getStatusMeta(status) {
  if (status === 'POTENTIALLY_ELIGIBLE') {
    return { cls: 'eligible', label: 'Potentially Eligible', icon: CheckCircle2 };
  }
  if (status === 'POTENTIALLY_NOT_COVERED' || status === 'POTENTIALLY_EXCLUDED') {
    return {
      cls: 'not-covered',
      label: status === 'POTENTIALLY_EXCLUDED' ? 'Potentially Excluded' : 'Potentially Not Covered',
      icon: XCircle,
    };
  }
  if (status === 'MANUFACTURER_INSPECTION_REQUIRED') {
    return { cls: 'insufficient', label: 'Inspection Required', icon: AlertTriangle };
  }
  return { cls: 'insufficient', label: 'Insufficient Information', icon: AlertTriangle };
}

function computeTimelineProgress(warranty) {
  if (!warranty?.start_date || !warranty?.end_date || !warranty?.reference_date) return null;
  const start = Date.parse(warranty.start_date);
  const end = Date.parse(warranty.end_date);
  const now = Date.parse(warranty.reference_date);
  if (Number.isNaN(start) || Number.isNaN(end) || Number.isNaN(now) || end <= start) return null;
  return Math.max(2, Math.min(100, Math.round(((now - start) / (end - start)) * 100)));
}

export function AssessmentResultsStep() {
  const { assessment, setStep, fetchReport, toggleChecklist, loading } = useClaim();
  const [showTrace, setShowTrace] = useState(false);

  if (!assessment) {
    return (
      <div className="card stack-md">
        <p className="text-muted">No completed assessment found yet. Please describe your issue to launch the agent.</p>
        <div>
          <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
            Go to Describe Issue
          </button>
        </div>
      </div>
    );
  }

  const {
    claim_id,
    invoice,
    warranty,
    eligibility,
    evidence,
    sources,
    support_channels = [],
    evidence_checklist = [],
    completeness_completed = 0,
    completeness_total = 0,
    agent_trace = [],
    adaptive_decisions = [],
    active_scenario,
    extended_warranty_notes = [],
    coverage_conditions,
    exclusions,
    missing_information,
    warnings,
    next_steps,
  } = assessment;

  const meta = getStatusMeta(eligibility.status);
  const StatusIcon = meta.icon;
  const progressPct = computeTimelineProgress(warranty);

  const handlePrepareClaim = async () => {
    setStep(6);
    await fetchReport();
  };

  return (
    <div className="stack-lg">
      {/* Results Header & Quick Actions */}
      <div className="card">
        <div className="results-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>
                {invoice.product_name || 'Product Warranty Assessment'}
              </h2>
              {assessment.is_demo && <span className="badge badge-warning">DEMO FIXTURE</span>}
              {!assessment.is_demo && assessment.is_synthetic_sample && (
                <span className="badge badge-neutral">Synthetic Sample · Live AI</span>
              )}
            </div>
            <div className="results-meta">
              <span><strong>Manufacturer:</strong> {invoice.manufacturer || invoice.brand || 'Not confirmed'}</span>
              <span><strong>Claim Ref:</strong> <span className="font-mono">{assessment.claim_reference}</span></span>
              <span><strong>Assessed:</strong> {assessment.assessment_date} ({warranty.timezone})</span>
            </div>
          </div>

          <div className="inline-actions">
            <a href={api.getReportPdfUrl(claim_id)} className="btn btn-secondary btn-sm" download>
              <Download size={14} aria-hidden="true" />
              <span>Download PDF</span>
            </a>
            <button type="button" className="btn btn-primary btn-sm" onClick={handlePrepareClaim}>
              <span>Prepare Claim Documents</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Distinct Separation: Warranty Window vs Defect Coverage Assessment */}
        <div className="status-banner" style={{ padding: 0, border: 'none', background: 'transparent', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
          <div className={`status-banner ${meta.cls}`} role="status">
            <div className="status-icon-box" aria-hidden="true">
              <StatusIcon size={24} />
            </div>
            <div>
              <div className="status-kicker">Preliminary Defect Coverage</div>
              <div className="status-headline" style={{ fontSize: 19 }}>{meta.label}</div>
              <p style={{ fontSize: 14, lineHeight: 1.55 }}>{eligibility.summary}</p>
            </div>
          </div>

          <div
            className="card-subtle"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 6,
              borderRadius: 20,
              padding: 22,
              background: '#FAFBF8',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#73796F' }}>
              Independent Warranty Window
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 20, fontWeight: 800 }}>
                {warranty.status}
              </span>
              {warranty.is_provisional && <span className="badge badge-warning">Provisional</span>}
            </div>
            <p className="text-muted text-sm">
              {warranty.start_date ? `Start: ${warranty.start_date}` : 'Start date unknown'}
              {' · '}
              {warranty.end_date ? `End: ${warranty.end_date}` : 'End date unknown'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {warranty.days_remaining != null && (
                <span className="badge badge-success">{warranty.days_remaining} day(s) remaining</span>
              )}
              {warranty.days_expired != null && (
                <span className="badge badge-error">Expired {warranty.days_expired} day(s) ago</span>
              )}
              {warranty.end_date && (
                <a href={api.getWarrantyIcsUrl(claim_id)} className="btn btn-secondary btn-sm" style={{ padding: '3px 9px', fontSize: 11.5 }} download>
                  <Calendar size={12} aria-hidden="true" />
                  <span>Save .ics reminder</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Adaptive Scenario / Branch Note */}
        {(active_scenario || adaptive_decisions.length > 0) && (
          <div className="card-subtle mt-3" style={{ background: '#F4FBE4', borderColor: '#C7E092' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5 }}>
                <GitBranch size={16} color="#16834B" aria-hidden="true" />
                <strong>Agent Path:</strong> {active_scenario}
              </div>
              {agent_trace.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setShowTrace((v) => !v)}
                >
                  {showTrace ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  <span>{showTrace ? 'Hide tool trace' : `View agent trace (${agent_trace.length} steps)`}</span>
                </button>
              )}
            </div>
            {adaptive_decisions.length > 0 && (
              <ul className="text-sm" style={{ paddingLeft: 20, marginTop: 6, color: '#3F4A37' }}>
                {adaptive_decisions.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            )}
            {showTrace && agent_trace.length > 0 && (
              <div className="stack-sm mt-3">
                {agent_trace.map((st) => (
                  <div key={st.step_id} className="text-sm" style={{ background: '#FFFFFF', padding: '8px 11px', borderRadius: 10, border: '1px solid #DDE8C8' }}>
                    <strong>{st.title}</strong>{' '}
                    <span className="font-mono text-muted" style={{ fontSize: 11.5 }}>({st.tool_name})</span>{' '}
                    <span className="badge badge-neutral" style={{ marginLeft: 4 }}>{st.status}</span>
                    <div className="text-muted" style={{ marginTop: 2 }}>{st.result_summary || st.action_summary}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-muted text-sm mt-3" style={{ lineHeight: 1.5 }}>
          <strong>Disclaimer:</strong> {eligibility.disclaimer}
        </p>
      </div>

      {/* Extended Warranty Notes (when supplied) */}
      {extended_warranty_notes.length > 0 && (
        <div className="alert alert-info">
          <AlertTriangle size={18} className="alert-icon" color="#2563EB" aria-hidden="true" />
          <div className="alert-content">
            <div className="alert-title">Extended warranty tracked separately</div>
            {extended_warranty_notes.map((n, idx) => <div key={idx}>{n}</div>)}
          </div>
        </div>
      )}

      {/* Warranty Timeline */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <Calendar size={18} aria-hidden="true" />
          <h3 className="card-title">Warranty validity timeline</h3>
        </div>
        <p className="card-subtitle">
          Deterministic Python arithmetic ({warranty.timezone}). {warranty.duration_label ? `Duration used: ${warranty.duration_label}.` : 'Duration not verified.'}
        </p>
        {progressPct !== null ? (
          <>
            <div className="timeline-bar">
              <div className={`timeline-fill ${warranty.status === 'Expired' ? 'expired' : ''}`} style={{ width: `${progressPct}%` }} />
            </div>
            <div className="timeline-points">
              <div>
                <div className="timeline-point-label">Purchase / Start Date</div>
                <div className="timeline-point-val">{warranty.start_date}</div>
              </div>
              <div>
                <div className="timeline-point-label">Assessment Date (IST)</div>
                <div className="timeline-point-val">{warranty.reference_date}</div>
              </div>
              <div>
                <div className="timeline-point-label">Calculated Expiry Date</div>
                <div className="timeline-point-val">{warranty.end_date}</div>
              </div>
            </div>
          </>
        ) : (
          <div className="alert alert-warning mt-3">
            <AlertTriangle size={18} className="alert-icon" aria-hidden="true" />
            <div className="alert-content">
              <strong>Incomplete timeline:</strong> Cannot compute definitive expiry date without both a valid purchase date and verified warranty duration.
            </div>
          </div>
        )}
      </section>

      {/* Evidence Completeness Checklist (Interactive!) */}
      {evidence_checklist.length > 0 && (
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
            <div>
              <h3 className="card-title">Claim readiness &amp; evidence checklist</h3>
              <p className="card-subtitle">
                Transparent checklist count (not an approval probability). User confirmations are labelled separately from verified evidence.
              </p>
            </div>
            <span className="badge badge-dark">
              {completeness_completed} of {completeness_total} items ready
            </span>
          </div>
          <div className="stack-sm">
            {evidence_checklist.map((item) => {
              const isLockedVerified = item.status === 'available' && (item.source_type === 'invoice' || item.source_type === 'research');
              const isChecked = item.status === 'available' || item.status === 'user_confirmed';
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '11px 14px',
                    border: '1px solid #E2E6DE',
                    borderRadius: 12,
                    background: isChecked ? '#F7FCF9' : '#FFFFFF',
                  }}
                >
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isLockedVerified || loading.checklist}
                      onChange={(e) => toggleChecklist(item.id, e.target.checked)}
                      style={{ marginTop: 4, width: 16, height: 16, cursor: isLockedVerified ? 'default' : 'pointer' }}
                      aria-label={item.label}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{item.label}</div>
                      <div className="text-muted text-sm">{item.why_it_matters}</div>
                    </div>
                  </div>
                  <span className={`badge ${item.status === 'available' ? 'badge-success' : item.status === 'user_confirmed' ? 'badge-dark' : item.status === 'uncertain' ? 'badge-warning' : 'badge-neutral'}`}>
                    {item.status === 'available' ? `Verified (${item.source_type})` : item.status === 'user_confirmed' ? 'User confirmed' : item.status}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4-Lane Evidence Workspace */}
      <section>
        <h3 className="section-heading">Evidence workspace</h3>
        <p className="section-sub">Facts, retrieved policy snippets, AI interpretation, and missing gaps remain visibly separated.</p>
        <div className="workspace-grid">
          <div className="evidence-lane facts">
            <span className="lane-tag">Verified Invoice Facts</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <FileText size={16} aria-hidden="true" />
              <strong style={{ fontSize: 15 }}>User-confirmed record</strong>
            </div>
            <ul className="fact-list">
              {(eligibility.invoice_fact_references || []).map((fact, idx) => (
                <li key={idx}><span aria-hidden="true">•</span><span>{fact}</span></li>
              ))}
              <li><span aria-hidden="true">•</span><span><strong>Reported issue:</strong> {assessment.issue.description}</span></li>
              {assessment.issue.affected_component && (
                <li><span aria-hidden="true">•</span><span><strong>Component noted:</strong> {assessment.issue.affected_component}</span></li>
              )}
            </ul>
          </div>

          <div className="evidence-lane policy">
            <span className="lane-tag">Manufacturer Policy Evidence</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Globe size={16} color="#2563EB" aria-hidden="true" />
              <strong style={{ fontSize: 15 }}>Retrieved snippets ({evidence.length})</strong>
            </div>
            {evidence.length > 0 ? (
              <ul className="fact-list">
                {evidence.slice(0, 4).map((ev) => (
                  <li key={ev.source_id}>
                    <span className="source-id" style={{ flexShrink: 0 }}>[{ev.citation_index}]</span>
                    <span style={{ fontSize: 13 }}>
                      <strong>{ev.domain}</strong> — {ev.excerpt.slice(0, 165)}{ev.excerpt.length > 165 ? '…' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted text-sm">No policy evidence snippets were returned.</p>
            )}
          </div>

          <div className="evidence-lane ai">
            <span className="lane-tag">Preliminary AI Interpretation</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Sparkles size={16} color="#16834B" aria-hidden="true" />
              <strong style={{ fontSize: 15 }}>Reasoning tied to citations</strong>
            </div>
            <p className="text-sm" style={{ lineHeight: 1.6, marginBottom: 10 }}>{eligibility.reasoning}</p>
            {eligibility.supporting_evidence_ids?.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <span className="text-muted text-sm">Citations:</span>
                {eligibility.supporting_evidence_ids.map((id) => (
                  <span key={id} className="source-id">{id}</span>
                ))}
              </div>
            )}
          </div>

          <div className="evidence-lane missing">
            <span className="lane-tag">Missing Information &amp; Uncertainties</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <HelpCircle size={16} color="#B45309" aria-hidden="true" />
              <strong style={{ fontSize: 15 }}>Gaps requiring verification</strong>
            </div>
            <ul className="fact-list">
              {[...(missing_information || []), ...(eligibility.uncertainties || [])].length > 0 ? (
                [...(missing_information || []), ...(eligibility.uncertainties || [])].map((item, idx) => (
                  <li key={idx}><span aria-hidden="true">•</span><span>{item}</span></li>
                ))
              ) : (
                <li>No major gaps flagged beyond standard authorised inspection.</li>
              )}
            </ul>
          </div>
        </div>
      </section>

      {/* Coverage & Exclusions */}
      <div className="workspace-grid">
        <div className="card stack-sm">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} color="#16834B" aria-hidden="true" />
            <h3 className="card-title">Potentially covered conditions</h3>
          </div>
          {coverage_conditions?.length > 0 ? (
            <ul className="fact-list">
              {coverage_conditions.map((c, idx) => (
                <li key={idx}>
                  <span aria-hidden="true">•</span>
                  <div>
                    <div>{c.statement}</div>
                    {c.evidence_ids?.length > 0 && (
                      <div className="inline-actions mt-2">{c.evidence_ids.map((id) => <span key={id} className="source-id">{id}</span>)}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted text-sm">No verified coverage conditions extracted.</p>
          )}
        </div>

        <div className="card stack-sm">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldAlert size={18} color="#DC2626" aria-hidden="true" />
            <h3 className="card-title">Potential exclusions</h3>
          </div>
          {exclusions?.length > 0 ? (
            <ul className="fact-list">
              {exclusions.map((x, idx) => (
                <li key={idx}>
                  <span aria-hidden="true">•</span>
                  <div>
                    <div>{x.statement}</div>
                    {x.evidence_ids?.length > 0 && (
                      <div className="inline-actions mt-2">{x.evidence_ids.map((id) => <span key={id} className="source-id">{id}</span>)}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted text-sm">No specific exclusion clauses extracted.</p>
          )}
        </div>
      </div>

      {/* Verified Official Support Channels */}
      {support_channels.length > 0 && (
        <section className="card stack-sm">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Headphones size={18} color="#16834B" aria-hidden="true" />
            <h3 className="card-title">Verified support &amp; warranty channels</h3>
          </div>
          <div className="sources-grid">
            {support_channels.map((ch) => (
              <div key={ch.url} className="card-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{ch.label}</div>
                  <div className="text-muted text-sm">{ch.domain} · {ch.note}</div>
                </div>
                {isSafeExternalUrl(ch.url) && (
                  <a href={ch.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                    <span>Open</span>
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Retrieved Sources */}
      <section>
        <h3 className="section-heading">Retrieved sources ({sources.length})</h3>
        <p className="section-sub">Numbered citations match actual pages returned by Tavily. Limitations are disclosed honestly.</p>
        <div className="sources-grid">
          {sources.map((src) => {
            const safeHref = isSafeExternalUrl(src.url) ? src.url : null;
            const badgeCls = src.is_demo ? 'badge-warning' : src.is_official && src.verification_status.includes('relevant evidence') ? 'badge-success' : 'badge-warning';
            return (
              <article key={src.source_id} className="source-card">
                <div className="source-card-top">
                  <span className="source-id">[{src.citation_index}] {src.source_id}</span>
                  <span className={`badge ${badgeCls}`}>{src.domain}</span>
                </div>
                <div className="source-title">{src.title}</div>
                <div className="text-sm" style={{ fontWeight: 600, color: src.is_demo ? '#B45309' : src.is_official ? '#16834B' : '#B45309' }}>
                  {src.verification_status}
                </div>
                <p className="source-excerpt">{src.summary}</p>
                {src.source_limitation && (
                  <p className="text-sm" style={{ color: '#73796F', fontStyle: 'italic' }}>{src.source_limitation}</p>
                )}
                <div className="source-footer">
                  <span>{src.region} · Retrieved {src.retrieval_date}</span>
                  {safeHref && (
                    <a href={safeHref} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                      <span>Open Source</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {warnings?.length > 0 && (
        <div className="alert alert-warning">
          <AlertTriangle size={18} className="alert-icon" aria-hidden="true" />
          <div className="alert-content">
            <div className="alert-title">Research &amp; policy notes</div>
            <ul style={{ paddingLeft: 18, marginTop: 4 }}>{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
          </div>
        </div>
      )}

      {/* Next Steps */}
      <section className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
          <CheckSquare size={18} color="#16834B" aria-hidden="true" />
          <h3 className="card-title">Recommended next steps</h3>
        </div>
        <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
          {(next_steps || []).map((stepText, idx) => <li key={idx}>{stepText}</li>)}
        </ol>
        <div className="actions-bar">
          <button type="button" className="btn btn-secondary" onClick={() => setStep(3)}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Edit Issue Details</span>
          </button>
          <button type="button" className="btn btn-primary btn-lg" onClick={handlePrepareClaim}>
            <span>Prepare Claim Documents</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
