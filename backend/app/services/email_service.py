from __future__ import annotations

import json
from typing import List, Optional
from pydantic import BaseModel, Field

from app.config import Settings
from app.prompts.email_prompt import EMAIL_SYSTEM_PROMPT, EMAIL_USER_TEMPLATE
from app.schemas.claim import AssessmentResponse, ClaimEmailResponse, EmailPurpose
from app.services.gemini_service import GeminiService
from app.storage.claim_store import ClaimStore


class _GeminiEmailPayload(BaseModel):
    subject: str = Field(max_length=200)
    body: str = Field(max_length=4500)
    warnings: List[str] = Field(default_factory=list)


def _build_deterministic_email(
    assessment: AssessmentResponse,
    purpose: EmailPurpose,
    recipient: Optional[str],
) -> ClaimEmailResponse:
    inv = assessment.invoice
    product = inv.product_name or "Product (name to be confirmed)"
    model_line = f"Model Number: {inv.model_number}" if inv.model_number else "Model Number: [Insert model number if available]"
    date_line = inv.purchase_date or "[Insert purchase date]"
    inv_line = inv.invoice_number or "[Insert invoice number]"
    brand = inv.brand or "Customer Support"

    if purpose == "warranty_claim":
        subject = f"Warranty Inspection Request – {product} | Invoice {inv_line}"
        opening_request = (
            f"I am writing to request assistance with a potential warranty issue involving my {product}."
        )
    elif purpose == "warranty_clarification":
        subject = f"Request for Warranty Terms Clarification — {product} (India)"
        opening_request = (
            "I am writing to request clarification on the applicable standard manufacturer warranty terms, "
            "coverage period, and exclusions in India for the product detailed below."
        )
    elif purpose == "rejection_followup":
        subject = f"Follow-Up Clarification on Warranty Decision — {product} (Ref: {assessment.claim_reference})"
        opening_request = (
            "I am writing to politely request clarification regarding the warranty decision for the product "
            "detailed below, including the applicable policy clause and written diagnostic findings."
        )
    else:
        subject = f"Diagnostic Inspection Request — {product} (Invoice: {inv_line})"
        opening_request = (
            "I am writing to request an authorised service-centre diagnostic inspection and written service "
            "job sheet for the issue described below."
        )

    warranty_line = (
        f"Based on the available information, the estimated standard warranty end date is {assessment.warranty.end_date} "
        f"(status: {assessment.warranty.status}; provisional: {'Yes' if assessment.warranty.is_provisional else 'No'})."
        if assessment.warranty.end_date
        else "I would appreciate confirmation of the exact warranty validity period applicable to my purchase date."
    )

    uncertainty_note = ""
    if assessment.eligibility.status == "INSUFFICIENT_INFORMATION":
        uncertainty_note = (
            "\nNote: I understand that final eligibility depends on your team's verification of applicable terms "
            "and physical/diagnostic inspection, and I would appreciate guidance on next steps.\n"
        )
    elif assessment.eligibility.status == "POTENTIALLY_NOT_COVERED":
        uncertainty_note = (
            "\nNote: I understand that this issue may fall outside standard warranty coverage. Please let me know "
            "the inspection procedure and any available repair or out-of-warranty service options.\n"
        )

    body = (
        f"Dear {brand} Support Team,\n\n"
        f"{opening_request}\n\n"
        "Product & Purchase Details:\n"
        f"- Product: {product}\n"
        f"- {model_line}\n"
        f"- Serial Number / IMEI: [Insert serial number or IMEI if applicable]\n"
        f"- Purchase Date: {date_line}\n"
        f"- Invoice Number: {inv_line}\n"
        f"- Seller: {inv.seller_name or '[Insert seller name]'}\n"
        f"- Claim Reference (personal tracking): {assessment.claim_reference}\n\n"
        "Reported Issue:\n"
        f"{assessment.issue.description}\n"
        + (f"Issue noticed around: {assessment.issue.issue_start_date}\n" if assessment.issue.issue_start_date else "")
        + f"\nWarranty Context:\n{warranty_line}\n"
        f"{uncertainty_note}\n"
        "Supporting Documents:\n"
        "- [Attach purchase invoice PDF/image before sending]\n"
        "- [Attach clear photos/video of the issue if helpful before sending]\n\n"
        "Could you please confirm the recommended authorised service centre procedure, any additional details "
        "required, and whether a diagnostic appointment can be scheduled?\n\n"
        "Thank you for your time and assistance.\n\n"
        "Sincerely,\n"
        "[Your Full Name]\n"
        "[Your Phone Number]\n"
        "[City, State]\n"
    )

    warnings = [
        "Replace bracketed placeholders (name, phone number, serial/IMEI, city) before sending.",
        "Attach your purchase invoice manually before sending; ClaimPilot does not send emails or attach files.",
    ]
    if not recipient:
        warnings.append("No recipient email address was supplied. Look up the official India support email from the manufacturer website.")
    if assessment.is_demo:
        warnings.append("DEMO MODE: This draft uses synthetic demonstration details.")

    return ClaimEmailResponse(
        claim_id=assessment.claim_id,
        purpose=purpose,
        recipient=recipient,
        subject=subject,
        body=body,
        warnings=warnings,
        is_demo=assessment.is_demo,
    )


class EmailService:
    def __init__(self, settings: Settings, gemini_service: GeminiService, store: ClaimStore) -> None:
        self._settings = settings
        self._gemini = gemini_service
        self._store = store

    def generate_email(
        self,
        assessment: AssessmentResponse,
        purpose: EmailPurpose,
        recipient: Optional[str],
    ) -> ClaimEmailResponse:
        if assessment.is_demo or (self._settings.demo_mode and not self._gemini.is_configured):
            draft = _build_deterministic_email(assessment, purpose, recipient)
            self._store.save_email(assessment.claim_id, draft)
            return draft

        if not self._gemini.is_configured:
            # Never invent fake live status; propagate clear error from GeminiService
            # unless caller explicitly operates in demo mode.
            draft = self._gemini.generate_structured(
                system_prompt=EMAIL_SYSTEM_PROMPT,
                user_parts=["{}"],
                response_schema=_GeminiEmailPayload,
            )

        context = {
            "claim_reference": assessment.claim_reference,
            "invoice": assessment.invoice.model_dump(),
            "issue": assessment.issue.model_dump(),
            "warranty": {
                "status": assessment.warranty.status,
                "start_date": assessment.warranty.start_date,
                "end_date": assessment.warranty.end_date,
                "duration_label": assessment.warranty.duration_label,
                "is_provisional": assessment.warranty.is_provisional,
            },
            "eligibility_status": assessment.eligibility.status,
            "eligibility_summary": assessment.eligibility.summary,
            "missing_information": assessment.missing_information,
        }

        prompt = EMAIL_USER_TEMPLATE.format(
            purpose=purpose,
            context_json=json.dumps(context, indent=2),
            recipient=recipient or "null",
        )

        payload = self._gemini.generate_structured(
            system_prompt=EMAIL_SYSTEM_PROMPT,
            user_parts=[prompt],
            response_schema=_GeminiEmailPayload,
            temperature=0.2,
            max_output_tokens=1500,
        )

        warnings = list(payload.warnings)
        warnings.append("Review and customise all details before sending. ClaimPilot does not send emails automatically.")
        if not recipient:
            warnings.append("No recipient supplied. Verify the official India support email from the manufacturer's website.")

        draft = ClaimEmailResponse(
            claim_id=assessment.claim_id,
            purpose=purpose,
            recipient=recipient,
            subject=payload.subject.strip(),
            body=payload.body.strip(),
            warnings=warnings[:8],
            is_demo=False,
        )
        self._store.save_email(assessment.claim_id, draft)
        return draft
