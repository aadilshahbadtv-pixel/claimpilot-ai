import { useState } from 'react';
import { RotateCcw, FlaskConical } from 'lucide-react';
import { useClaim } from '../context/ClaimContext';
import { WorkflowStepper } from '../components/layout/WorkflowStepper';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { InvoiceUploadStep } from '../components/invoice/InvoiceUploadStep';
import { VerifyDetailsStep } from '../components/invoice/VerifyDetailsStep';
import { DescribeIssueStep } from '../components/assessment/DescribeIssueStep';
import { ResearchLoadingStep } from '../components/assessment/ResearchLoadingStep';
import { AssessmentResultsStep } from '../components/assessment/AssessmentResultsStep';
import { PrepareClaimStep } from '../components/claim/PrepareClaimStep';

export function ClaimWorkflowPage() {
  const { step, setStep, claimId, assessment, isDemoClaim, startOver, loading } = useClaim();
  const [showResetModal, setShowResetModal] = useState(false);

  let maxReachable = 1;
  if (claimId) maxReachable = 3;
  if (assessment) maxReachable = 6;

  const hasProgress = Boolean(claimId) || step > 1;

  const handleConfirmReset = async () => {
    setShowResetModal(false);
    await startOver();
  };

  return (
    <div className="stack-md">
      <div className="workflow-top" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: 'var(--text-h3)', fontWeight: 700, letterSpacing: 'var(--tracking-snug)' }}>
            Warranty Claim
          </h2>
          {isDemoClaim && (
            <span className="badge badge-warning">
              <FlaskConical size={12} aria-hidden="true" />
              Synthetic Demo
            </span>
          )}
        </div>

        {hasProgress && (
          <button
            type="button"
            className="btn btn-secondary btn-sm no-print"
            onClick={() => setShowResetModal(true)}
            disabled={loading.upload || loading.assess}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Start Over</span>
          </button>
        )}
      </div>

      <WorkflowStepper
        currentStep={step}
        maxReachableStep={maxReachable}
        onStepClick={(target) => setStep(target)}
      />

      {step === 1 && <InvoiceUploadStep />}
      {step === 2 && <VerifyDetailsStep />}
      {step === 3 && <DescribeIssueStep />}
      {step === 4 && <ResearchLoadingStep />}
      {step === 5 && <AssessmentResultsStep />}
      {step === 6 && <PrepareClaimStep />}

      <ConfirmModal
        open={showResetModal}
        title="Start a new claim?"
        message="This clears your current invoice details, reported issue, assessment, report, and email draft from this temporary session."
        confirmLabel="Clear & Start Over"
        cancelLabel="Keep Working"
        onConfirm={handleConfirmReset}
        onCancel={() => setShowResetModal(false)}
      />
    </div>
  );
}
