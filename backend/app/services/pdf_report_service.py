from __future__ import annotations

import io
from typing import Optional
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.schemas.claim import ClaimReportResponse


def _safe(text: object, fallback: str = "Not confirmed") -> str:
    if text is None:
        return fallback
    s = str(text).strip()
    if not s:
        return fallback
    # Normalize ₹ to INR so Helvetica renders reliably without missing glyphs
    return escape(s.replace("₹", "INR ").replace("—", "-").replace("–", "-"))


class _NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_footer(total)
            super().showPage()
        super().save()

    def _draw_footer(self, total: int):
        self.saveState()
        self.setStrokeColor(colors.HexColor("#DCE5E3"))
        self.setLineWidth(0.5)
        self.line(16 * mm, 12 * mm, A4[0] - 16 * mm, 12 * mm)
        self.setFont("Helvetica", 7.8)
        self.setFillColor(colors.HexColor("#647470"))
        self.drawString(16 * mm, 8.2 * mm, "ClaimPilot AI — Preliminary Warranty Claim Assessment Report")
        self.drawRightString(A4[0] - 16 * mm, 8.2 * mm, f"Page {self._pageNumber} of {total}")
        self.restoreState()


def generate_claim_report_pdf(
    report: ClaimReportResponse,
    *,
    claimant: Optional[dict] = None,
    version_number: int = 1,
) -> bytes:
    """
    Generate a polished 11-section A4 portrait white-background PDF claim report.
    Grounded strictly in verified user inputs and retrieved evidence.
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=17 * mm,
        title=f"ClaimPilot AI - {report.claim_reference}",
    )

    styles = getSampleStyleSheet()
    kicker = ParagraphStyle("Kicker", parent=styles["Normal"], fontSize=8, fontName="Helvetica-Bold", textColor=colors.HexColor("#C5F467"))
    h_title = ParagraphStyle("HTitle", parent=styles["Heading1"], fontSize=16.5, textColor=colors.white, spaceAfter=2)
    h_meta = ParagraphStyle("HMeta", parent=styles["Normal"], fontSize=8.3, textColor=colors.HexColor("#D4DDD8"), leading=11.5)
    sec_h = ParagraphStyle("SecH", parent=styles["Heading2"], fontSize=10, fontName="Helvetica-Bold", textColor=colors.HexColor("#101B19"), spaceBefore=11, spaceAfter=4)
    body = ParagraphStyle("Body", parent=styles["Normal"], fontSize=9, leading=13, textColor=colors.HexColor("#161815"))
    small = ParagraphStyle("Small", parent=styles["Normal"], fontSize=8.2, leading=11.4, textColor=colors.HexColor("#4B5754"))
    warn = ParagraphStyle("Warn", parent=styles["Normal"], fontSize=8.4, leading=11.8, textColor=colors.HexColor("#92400E"), backColor=colors.HexColor("#FFFBEB"), borderColor=colors.HexColor("#F5CFA1"), borderWidth=0.6, borderPadding=6)

    # SECTION 1 — DOCUMENT HEADER
    inv = report.product_details
    w = report.warranty_validity
    el = report.preliminary_eligibility
    story = [
        Table(
            [
                [
                    Paragraph("CLAIMPILOT AI  |  WARRANTY CLAIM ASSESSMENT REPORT", kicker),
                    Paragraph(
                        f"<b>Ref:</b> {_safe(report.claim_reference)}<br/>"
                        f"<b>Date:</b> {_safe(report.report_generated_date)} &nbsp;|&nbsp; <b>v{version_number}</b>",
                        h_meta,
                    ),
                ],
                [
                    Paragraph(_safe(inv.product_name, "Warranty Claim Report"), h_title),
                    Paragraph(
                        f"<b>Status:</b> {_safe(el.status)}<br/>"
                        f"<b>Mode:</b> {'DEMO FIXTURE' if report.is_demo else ('SYNTHETIC SAMPLE (LIVE)' if report.is_synthetic_sample else 'LIVE INVESTIGATION')}",
                        h_meta,
                    ),
                ],
            ],
            colWidths=[116 * mm, 62 * mm],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#111310")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 11),
                ("RIGHTPADDING", (0, 0), (-1, -1), 11),
                ("TOPPADDING", (0, 0), (-1, 0), 10),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 10),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            ]),
        ),
        Spacer(1, 7),
    ]

    if report.is_demo or report.is_synthetic_sample:
        notice = (
            "<b>DEMO MODE NOTICE:</b> Uses synthetic fixtures and simulated policy snippets, not live retrieval."
            if report.is_demo
            else "<b>SYNTHETIC SAMPLE NOTICE:</b> Input invoice is fictional; AI extraction and web research ran live."
        )
        story.append(Paragraph(notice, warn))
        story.append(Spacer(1, 5))

    # SECTION 2 — CLAIMANT INFORMATION
    story.append(Paragraph("2. CLAIMANT INFORMATION", sec_h))
    if claimant:
        c_rows = [[
            Paragraph("<b>Name</b>", small), Paragraph(_safe(claimant.get("full_name")), body),
            Paragraph("<b>Email</b>", small), Paragraph(_safe(claimant.get("email")), body),
        ], [
            Paragraph("<b>Contact</b>", small), Paragraph(_safe(claimant.get("phone"), "Not supplied"), body),
            Paragraph("<b>Country / Region</b>", small), Paragraph(_safe(claimant.get("country"), "India"), body),
        ]]
    else:
        c_rows = [[
            Paragraph("<b>Name</b>", small), Paragraph("Guest session (not supplied)", body),
            Paragraph("<b>Country / Region</b>", small), Paragraph(_safe(inv.country_region, "India"), body),
        ]]
    story.append(Table(
        c_rows,
        colWidths=[28 * mm, 61 * mm, 30 * mm, 59 * mm],
        style=TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#DCE5E3")),
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F5F8F7")),
            ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F5F8F7")),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]),
    ))

    # SECTION 3 — PRODUCT INFORMATION
    price_str = f"{inv.currency or 'INR'} {inv.purchase_price:,.2f}" if inv.purchase_price is not None else "Not confirmed"
    story.append(Paragraph("3. PRODUCT &amp; PURCHASE INFORMATION", sec_h))
    story.append(Table(
        [
            [Paragraph("<b>Product Name</b>", small), Paragraph(_safe(inv.product_name), body),
             Paragraph("<b>Brand</b>", small), Paragraph(_safe(inv.manufacturer or inv.brand), body)],
            [Paragraph("<b>Model Number</b>", small), Paragraph(_safe(inv.model_number), body),
             Paragraph("<b>Serial / IMEI</b>", small), Paragraph(_safe(inv.serial_number, "Not provided"), body)],
            [Paragraph("<b>Category</b>", small), Paragraph(_safe(inv.product_category, "Not specified"), body),
             Paragraph("<b>Seller</b>", small), Paragraph(_safe(inv.seller_name), body)],
            [Paragraph("<b>Invoice Number</b>", small), Paragraph(_safe(inv.invoice_number), body),
             Paragraph("<b>Purchase Date</b>", small), Paragraph(_safe(inv.purchase_date), body)],
            [Paragraph("<b>Purchase Price</b>", small), Paragraph(_safe(price_str), body),
             Paragraph("<b>Currency</b>", small), Paragraph(_safe(inv.currency, "INR"), body)],
        ],
        colWidths=[30 * mm, 59 * mm, 30 * mm, 59 * mm],
        style=TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#DCE5E3")),
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F5F8F7")),
            ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F5F8F7")),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]),
    ))

    # SECTION 4 — WARRANTY INFORMATION
    story.append(Paragraph("4. WARRANTY INFORMATION", sec_h))
    story.append(Table(
        [
            [Paragraph("<b>Warranty Provider</b>", small), Paragraph(_safe(inv.warranty_provider or inv.brand), body),
             Paragraph("<b>Warranty Type</b>", small), Paragraph("Standard Manufacturer" + (" + Extended noted" if inv.extended_warranty_info else ""), body)],
            [Paragraph("<b>Start Date</b>", small), Paragraph(_safe(w.start_date, "Unknown"), body),
             Paragraph("<b>Duration</b>", small), Paragraph(_safe(w.duration_label, "Unverified"), body)],
            [Paragraph("<b>Expiry Date</b>", small), Paragraph(_safe(w.end_date, "Unknown"), body),
             Paragraph("<b>Current Status</b>", small), Paragraph(f"<b>{_safe(w.status)}</b>" + (" (Provisional)" if w.is_provisional else ""), body)],
        ],
        colWidths=[32 * mm, 57 * mm, 30 * mm, 59 * mm],
        style=TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#DCE5E3")),
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F5F8F7")),
            ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F5F8F7")),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]),
    ))
    story.append(Spacer(1, 2))
    story.append(Paragraph(f"<i>Warranty Source Summary:</i> {_safe(report.manufacturer_warranty_summary)}", small))

    # SECTION 5 — REPORTED PRODUCT ISSUE
    iss = report.reported_issue
    story.append(Paragraph("5. REPORTED PRODUCT ISSUE", sec_h))
    story.append(Paragraph(_safe(iss.description), body))
    story.append(Paragraph(
        f"<b>Affected component:</b> {_safe(iss.affected_component, 'Not isolated')} &nbsp;|&nbsp; "
        f"<b>Issue started:</b> {_safe(iss.issue_start_date, 'Not specified')} &nbsp;|&nbsp; "
        f"<b>Physical damage:</b> {_safe(iss.physical_damage)} &nbsp;|&nbsp; "
        f"<b>Liquid damage:</b> {_safe(iss.liquid_damage)} &nbsp;|&nbsp; "
        f"<b>Prior repair:</b> {_safe(iss.previous_repair)} &nbsp;|&nbsp; "
        f"<b>Modified:</b> {_safe(iss.modifications)}",
        small,
    ))

    # SECTION 6 — WARRANTY INVESTIGATION
    story.append(Paragraph("6. WARRANTY INVESTIGATION FINDINGS", sec_h))
    cov_txt = "<br/>".join(f"- {_safe(c.statement)} {escape(str(c.evidence_ids)) if c.evidence_ids else ''}" for c in report.coverage_conditions) or "No confirmed coverage conditions extracted."
    exc_txt = "<br/>".join(f"- {_safe(x.statement)} {escape(str(x.evidence_ids)) if x.evidence_ids else ''}" for x in report.potential_exclusions) or "No explicit exclusion clauses extracted."
    story.append(Table(
        [
            [Paragraph("<b>Potentially Covered Conditions</b>", small), Paragraph("<b>Potential Exclusions</b>", small)],
            [Paragraph(cov_txt, small), Paragraph(exc_txt, small)],
        ],
        colWidths=[89 * mm, 89 * mm],
        style=TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#DCE5E3")),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#EFF4F3")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("PADDING", (0, 0), (-1, -1), 6),
        ]),
    ))

    # SECTION 7 — PRELIMINARY ASSESSMENT
    story.append(Paragraph("7. PRELIMINARY ASSESSMENT", sec_h))
    story.append(Paragraph(f"<b>Warranty Validity:</b> {_safe(w.status)} &nbsp;|&nbsp; <b>Preliminary Eligibility:</b> {_safe(el.status)} &nbsp;|&nbsp; <b>Inspection Required:</b> {'Yes' if el.physical_inspection_required else 'Unconfirmed'}", body))
    story.append(Spacer(1, 2))
    story.append(Paragraph(_safe(el.summary), body))
    story.append(Spacer(1, 2))
    story.append(Paragraph(f"<b>Reasoning:</b> {_safe(el.reasoning)}", small))

    # SECTION 8 — SUPPORTING DOCUMENT CHECKLIST
    if report.evidence_checklist:
        story.append(Paragraph("8. SUPPORTING DOCUMENT CHECKLIST", sec_h))
        ck_rows = [["Document / Item", "Status", "Purpose"]]
        for item in report.evidence_checklist:
            ck_rows.append([
                Paragraph(_safe(item.label), small),
                Paragraph(_safe(item.status.replace("_", " ").title()), small),
                Paragraph(_safe(item.why_it_matters), small),
            ])
        story.append(Table(
            ck_rows,
            colWidths=[58 * mm, 30 * mm, 90 * mm],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#111310")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8),
                ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#DCE5E3")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("PADDING", (0, 0), (-1, -1), 4.5),
            ]),
        ))

    # SECTION 9 — RECOMMENDED ACTIONS
    story.append(Paragraph("9. RECOMMENDED ACTIONS", sec_h))
    for i, step in enumerate(report.recommended_next_steps, start=1):
        story.append(Paragraph(f"{i}. {_safe(step)}", body))

    # SECTION 10 — REFERENCES
    story.append(Paragraph("10. REFERENCES &amp; RETRIEVED SOURCES", sec_h))
    if report.source_urls:
        for src in report.source_urls:
            safe_u = escape(src.url)
            story.append(Paragraph(
                f"<b>[{src.citation_index}] {_safe(src.title)}</b> ({_safe(src.domain)} · {_safe(src.verification_status)} · Retrieved {_safe(src.retrieval_date)})<br/>"
                f"<link href='{safe_u}' color='#08765F'>{safe_u}</link>",
                small,
            ))
            story.append(Spacer(1, 2.5))
    else:
        story.append(Paragraph("No external policy URLs were retrieved during this investigation.", small))

    # SECTION 11 — DISCLAIMER
    story.append(Spacer(1, 8))
    story.append(Paragraph(f"<b>11. DISCLAIMER:</b> {_safe(report.disclaimer)}", warn))

    doc.build(story, canvasmaker=_NumberedCanvas)
    return buf.getvalue()
