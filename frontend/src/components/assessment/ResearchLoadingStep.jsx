import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  GitBranch,
  HelpCircle,
  Loader2,
  RotateCcw,
  SkipForward,
  StopCircle,
  XCircle,
} from 'lucide-react';
import { useClaim } from '../../context/ClaimContext';

function StepIcon({ status }) {
  if (status === 'completed') return <CheckCircle2 size={17} color="var(--success)" aria-hidden="true" />;
  if (status === 'running' || status === 'retrying') {
    return <Loader2 size={17} color="var(--accent-secondary)" style={{ animation: 'spin 0.9s linear infinite' }} aria-hidden="true" />;
  }
  if (status === 'failed') return <XCircle size={17} color="var(--error)" aria-hidden="true" />;
  if (status === 'requires_user_input') return <HelpCircle size={17} color="var(--warning)" aria-hidden="true" />;
  if (status === 'skipped') return <SkipForward size={17} color="var(--text-muted)" aria-hidden="true" />;
  return <Clock size={17} color="var(--text-muted)" aria-hidden="true" />;
}

function statusBadgeClass(status) {
  if (status === 'completed') return 'badge-success';
  if (status === 'running' || status === 'retrying') return 'badge-dark';
  if (status === 'failed') return 'badge-error';
  if (status === 'requires_user_input') return 'badge-warning';
  return 'badge-neutral';
}

export function ResearchLoadingStep() {
  const {
    agentStatus,
    correctedInvoice,
    issueDescription,
    loading,
    error,
    runAssessment,
    submitClarification,
    cancelAgentRun,
    setStep,
    isDemoClaim,
  } = useClaim();

  const [clarifyAnswers, setClarifyAnswers] = useState({});

  const steps = agentStatus?.steps || [];
  const decisions = agentStatus?.adaptive_decisions || [];
  const questions = agentStatus?.clarification_questions || [];
  const runState = agentStatus?.run_state || (loading.assess ? 'running' : 'idle');
  const assessError = error?.scope === 'assess' ? error.message : agentStatus?.error_message;
  const completedCount = steps.filter((s) => s.status === 'completed' || s.status === 'skipped').length;
  const pct = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;
  const totalSources = steps.reduce((acc, s) => acc + (s.sources_found || 0), 0);

  return (
    <div className="stack-md" aria-live="polite">
      {/* Header strip */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div className="inline-actions">
            <h2 className="card-title">Live AI Agent Investigation Workspace</h2>
            <span className={`badge ${runState === 'completed' ? 'badge-success' : runState === 'failed' || runState === 'cancelled' ? 'badge-error' : runState === 'requires_user_input' ? 'badge-warning' : 'badge-dark'}`}>
              {runState.replaceAll('_', ' ')}
            </span>
            {isDemoClaim && <span className="badge badge-warning">DEMO FIXTURE</span>}
          </div>
          <p className="card-subtitle">Real backend tool executions polled live — zero simulated activity timers.</p>
        </div>
        <div className="inline-actions">
          {steps.length > 0 && (
            <span className="badge badge-neutral font-mono">{completedCount}/{steps.length} stages ({pct}%)</span>
          )}
          {loading.assess && (
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={cancelAgentRun}>
              <StopCircle size={15} /> <span>Cancel</span>
            </button>
          )}
        </div>
      </div>

      {/* 3-Panel Responsive Layout */}
      <div className="agent-workspace-3">
        {/* LEFT PANEL: Product & Context */}
        <aside className="card stack-sm">
          <div className="form-section-title" style={{ marginTop: 0 }}>Claim Context</div>
          <div className="kv-item"><strong>Product</strong>{correctedInvoice.product_name || 'Pending clarification'}</div>
          <div className="kv-item"><strong>Brand / Model</strong>{[correctedInvoice.brand, correctedInvoice.model_number].filter(Boolean).join(' · ') || 'Unconfirmed'}</div>
          <div className="kv-item"><strong>Purchase Date</strong>{correctedInvoice.purchase_date || 'Missing'}</div>
          <div className="kv-item"><strong>Reported Issue</strong><span className="text-sm text-muted">{issueDescription || 'Not supplied'}</span></div>
          <div className="kv-item"><strong>Objective</strong><span className="text-sm text-muted">Investigate coverage, verify sources, assess eligibility, prepare claim package.</span></div>
        </aside>

        {/* CENTER PANEL: Live Tool Trace */}
        <section className="card stack-sm">
          <div className="form-section-title" style={{ marginTop: 0 }}>Live Agent Activity</div>

          {runState === 'requires_user_input' && questions.length > 0 && (
            <form
              className="card-subtle stack-sm"
              style={{ borderColor: 'var(--warning-border)', background: 'var(--warning-bg)' }}
              onSubmit={(e) => {
                e.preventDefault();
                submitClarification(clarifyAnswers);
              }}
            >
              <strong>Clarification needed to continue</strong>
              {questions.map((q) => (
                <label key={q.id} className="field">
                  <span className="field-label">{q.question}</span>
                  <span className="field-hint">{q.reason}</span>
                  <input
                    type="text"
                    className="input"
                    required={q.required}
                    value={clarifyAnswers[q.field] || ''}
                    onChange={(e) => setClarifyAnswers((p) => ({ ...p, [q.field]: e.target.value }))}
                  />
                </label>
              ))}
              <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>
                Resume Investigation
              </button>
            </form>
          )}

          {(runState === 'failed' || runState === 'cancelled') && assessError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} className="alert-icon" />
              <div className="alert-content">
                <div className="alert-title">{runState === 'cancelled' ? 'Cancelled' : 'Investigation failed'}</div>
                <div>{assessError} Your completed details are preserved.</div>
              </div>
            </div>
          )}

          {steps.map((s) => (
            <div
              key={s.step_id}
              className="card-subtle"
              style={{
                display: 'flex',
                gap: 11,
                alignItems: 'flex-start',
                padding: '12px 13px',
                borderColor: s.status === 'running' ? 'var(--accent-secondary)' : s.status === 'completed' ? 'var(--success-border)' : s.status === 'failed' ? 'var(--error-border)' : 'var(--border)',
              }}
            >
              <div style={{ marginTop: 2, flexShrink: 0 }}><StepIcon status={s.status} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 13.5 }}>{s.title}</strong>
                  <span className={`badge ${statusBadgeClass(s.status)}`}>{s.status.replaceAll('_', ' ')}</span>
                </div>
                <div className="font-mono text-muted" style={{ fontSize: 11.5 }}>{s.tool_name}</div>
                <p className="text-muted text-sm mt-2">{s.result_summary || s.error_message || s.action_summary}</p>
                {s.decision_note && s.status !== 'pending' && (
                  <p className="text-sm" style={{ marginTop: 4, color: 'var(--warning-text)', fontWeight: 600 }}>
                    {s.decision_note}
                  </p>
                )}
              </div>
            </div>
          ))}

          <div className="actions-bar">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(3)} disabled={loading.assess}>
              <ArrowLeft size={15} /> <span>Back</span>
            </button>
            {(runState === 'failed' || runState === 'cancelled') && (
              <button type="button" className="btn btn-primary btn-sm" onClick={runAssessment}>
                <RotateCcw size={15} /> <span>Retry Investigation</span>
              </button>
            )}
          </div>
        </section>

        {/* RIGHT PANEL: Live Findings & Decisions */}
        <aside className="card stack-sm">
          <div className="form-section-title" style={{ marginTop: 0 }}>Findings &amp; Decisions</div>
          <div className="card-subtle">
            <div className="stat-label">Sources Retrieved</div>
            <div className="stat-value" style={{ fontSize: 24 }}>{totalSources}</div>
          </div>

          {decisions.length > 0 ? (
            <div className="alert alert-warning">
              <GitBranch size={16} className="alert-icon" />
              <div className="alert-content text-sm">
                <div className="alert-title">Adaptive Branching</div>
                <ul style={{ paddingLeft: 16, marginTop: 4 }}>
                  {decisions.map((d, i) => <li key={i}>{d}</li>)}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-muted text-sm">Adaptive branching decisions appear here automatically if the agent detects missing durations, conflicts, damage exclusions, or unclear models.</p>
          )}

          {agentStatus?.active_scenario && (
            <div className="text-sm">
              <strong>Scenario:</strong> <span className="text-muted">{agentStatus.active_scenario}</span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
