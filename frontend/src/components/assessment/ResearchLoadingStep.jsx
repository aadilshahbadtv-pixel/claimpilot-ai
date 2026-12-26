import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  GitBranch,
  RotateCcw,
  Sparkles,
  StopCircle,
} from 'lucide-react';
import { AgentProgressTrace } from './AgentProgressTrace';
import { useClaim } from '../../context/ClaimContext';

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
  const canRetryFallback = Boolean(agentStatus?.can_retry_fallback || error?.fallbackEligible);

  return (
    <div className="stack-md" aria-live="polite">
      {/* Compact Header Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-h3)', fontWeight: 700 }}>
            Warranty Investigation
            {isDemoClaim && <span className="badge badge-warning" style={{ marginLeft: 8 }}>DEMO FIXTURE</span>}
          </h2>
          <p className="text-muted text-sm">
            {correctedInvoice.product_name || 'Product'} · {issueDescription ? issueDescription.slice(0, 72) + (issueDescription.length > 72 ? '…' : '') : 'Reviewing reported issue'}
          </p>
        </div>

        <div className="inline-actions">
          {loading.assess && (
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={cancelAgentRun}>
              <StopCircle size={15} aria-hidden="true" /> <span>Cancel</span>
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(3)} disabled={loading.assess}>
            <ArrowLeft size={15} aria-hidden="true" /> <span>Back</span>
          </button>
        </div>
      </div>

      {/* Single Compact Interactive Progress Trace */}
      <AgentProgressTrace steps={steps} runState={runState} />

      {/* Clarification prompt (Scenario C) */}
      {runState === 'requires_user_input' && questions.length > 0 && (
        <form
          className="card stack-sm"
          style={{ borderColor: 'var(--warning-border)', background: 'var(--warning-bg)' }}
          onSubmit={(e) => {
            e.preventDefault();
            submitClarification(clarifyAnswers);
          }}
        >
          <strong>Clarification needed to continue</strong>
          {questions.map((q) => (
            <div key={q.id} className="field">
              <label htmlFor={`clarify-${q.id}`} className="field-label">{q.question}</label>
              <span className="field-hint">{q.reason}</span>
              <input
                id={`clarify-${q.id}`}
                type="text"
                className="input"
                required={q.required}
                value={clarifyAnswers[q.field] || ''}
                onChange={(e) => setClarifyAnswers((p) => ({ ...p, [q.field]: e.target.value }))}
              />
            </div>
          ))}
          <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>
            Resume Investigation
          </button>
        </form>
      )}

      {/* Recoverable Error State + Lighter Model Fallback Option */}
      {(runState === 'failed' || runState === 'cancelled') && assessError && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} className="alert-icon" aria-hidden="true" />
          <div className="alert-content stack-sm">
            <div>
              <div className="alert-title">{runState === 'cancelled' ? 'Investigation cancelled' : 'Investigation interrupted'}</div>
              <div>{assessError} Your invoice details and completed steps are preserved.</div>
            </div>
            <div className="inline-actions">
              <button type="button" className="btn btn-primary btn-sm" disabled={loading.assess} onClick={() => runAssessment({ useFallbackModel: false })}>
                <RotateCcw size={14} aria-hidden="true" /> <span>Retry Investigation</span>
              </button>
              {canRetryFallback && (
                <button type="button" className="btn btn-secondary btn-sm" disabled={loading.assess} onClick={() => runAssessment({ useFallbackModel: true })}>
                  <Sparkles size={14} aria-hidden="true" /> <span>Retry with Lighter Model</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {decisions.length > 0 && (
        <div className="agent-branch-note text-sm">
          <div className="inline-actions" style={{ marginBottom: 4 }}>
            <GitBranch size={15} aria-hidden="true" />
            <strong>Adaptive branching notes</strong>
          </div>
          <ul style={{ paddingLeft: 18 }}>
            {decisions.map((d, i) => <li key={i}>{d}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
