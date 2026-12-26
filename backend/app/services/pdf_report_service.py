from __future__ import annotations

import io
from typing import Literal, Optional
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.schemas.claim import ClaimReportResponse

PdfTheme = Literal["light", "dark"]

_PALETTES = {
    "light": {
        "page_bg": "#F7F8F2",
        "surface": "#FCFCF9",
        "surface_alt": "#EFF1E8",
        "header_bg": "#0B0B0C",
        "header_kicker": "#C6F432",
        "header_title": "#F7F8F2",
        "header_meta": "#C8CABF",
        "heading": "#0B0B0C",
        "body": "#0B0B0C",
        "muted": "#50535B",
        "border": "#DCDFD2",
        "link": "#3D5400",
        "warn_text": "#7C4205",
        "warn_bg": "#FDF5E4",
        "warn_border": "#E8CFA0",
        "th_bg": "#0B0B0C",
        "th_text": "#C6F432",
        "accent_bar": "#C6F432",
    },
    "dark": {
        "page_bg": "#0B1210",
        "surface": "#121C18",
        "surface_alt": "#182520",
        "header_bg": "#080E0C",
        "header_kicker": "#C5F467",
        "header_title": "#EFF6F2",
        "header_meta": "#A8BAB3",
        "heading": "#C5F467",
        "body": "#EFF6F2",
        "muted": "#A8BAB3",
        "border": "#2A3E35",
        "link": "#5EE5AE",
        "warn_text": "#FDE68A",
        "warn_bg": "#2B220F",
        "warn_border": "#7A5915",
        "th_bg": "#182520",
        "th_text": "#C5F467",
        "accent_bar": "#5EE5AE",
    },
}


def _safe(text: object, fallback: str = "Not confirmed") -> str:
    if text is None:
        return fallback
    s = str(text).strip()
    if not s:
        return fallback
    return escape(s.replace("₹", "INR ").replace("—", "-").replace("–", "-"))


def _make_canvas_class(palette: dict):
    class _ThemedNumberedCanvas(canvas.Canvas):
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
            self.setStrokeColor(colors.HexColor(palette["border"]))
            self.setLineWidth(0.5)
            self.line(16 * mm, 12 * mm, A4[0] - 16 * mm, 12 * mm)
            self.setFont("Helvetica", 7.8)
            self.setFillColor(colors.HexColor(palette["muted"]))
            self.drawString(16 * mm, 8.2 * mm, "ClaimPilot AI — Warranty Claim Report")
            self.drawRightString(A4[0] - 16 * mm, 8.2 * mm, f"Page {self._pageNumber} of {total}")
            self.restoreState()

    return _ThemedNumberedCanvas


def generate_claim_report_pdf(
    report: ClaimReportResponse,
    *,
    claimant: Optional[dict] = None,
    version_number: int = 1,
    theme: str = "light",
) -> bytes:
    """
    Generate a theme-aware 11-section A4 Warranty Claim Report PDF.
    Supports 'light' (Soft Ivory / Midnight Black / Lime Green) and
    'dark' (existing dark palette). Preserves all 11 sections unchanged.
    """
    norm_theme = "dark" if str(theme).strip().lower() == "dark" else "light"
    p = _PALETTES[norm_theme]

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=17 * mm,
        title=f"Warranty Claim Report - {report.claim_reference}",
    )

    def _paint_page_bg(c, _doc):
        c.saveState()
        c.setFillColor(colors.HexColor(p["page_bg"]))
        c.rect(0, 0, A4[0], A4[1], fill=1, stroke=0)
        c.restoreState()

    styles = getSampleStyleSheet()
    kicker = ParagraphStyle("Kicker", parent=styles["Normal"], fontSize=8, fontName="Helvetica-Bold", textColor=colors.HexColor(p["header_kicker"]))
    h_title = ParagraphStyle("HTitle", parent=styles["Heading1"], fontSize=18, leading=22, textColor=colors.HexColor(p["header_title"]), spaceAfter=2)
    h_meta = ParagraphStyle("HMeta", parent=styles["Normal"], fontSize=8.3, textColor=colors.HexColor(p["header_meta"]), leading=11.5)
    sec_h = ParagraphStyle("SecH", parent=styles["Heading2"], fontSize=11, fontName="Helvetica-Bold", textColor=colors.HexColor(p["heading"]), spaceBefore=12, spaceAfter=4)
    body = ParagraphStyle("Body", parent=styles["Normal"], fontSize=9.2, leading=13.4, textColor=colors.HexColor(p["body"]))
    small = ParagraphStyle("Small", parent=styles["Normal"], fontSize=8.2, leading=11.6, textColor=colors.HexColor(p["muted"]))
    cell = ParagraphStyle("Cell", parent=styles["Normal"], fontSize=8.6, leading=12, textColor=colors.HexColor(p["body"]))
    cell_lbl = ParagraphStyle("CellLbl", parent=styles["Normal"], fontSize=8.1, fontName="Helvetica-Bold", leading=11.5, textColor=colors.HexColor(p["muted"]))
    th_style = ParagraphStyle("ThStyle", parent=styles["Normal"], fontSize=8.2, fontName="Helvetica-Bold", textColor=colors.HexColor(p["th_text"]))
    warn = ParagraphStyle(
        "Warn",
        parent=styles["Normal"],
        fontSize=8.4,
        leading=12,
        textColor=colors.HexColor(p["warn_text"]),
        backColor=colors.HexColor(p["warn_bg"]),
        borderColor=colors.HexColor(p["warn_border"]),
        borderWidth=0.6,
        borderPadding=6,
    )

    grid_color = colors.HexColor(p["border"])
    surface_color = colors.HexColor(p["surface"])
    surface_alt_color = colors.HexColor(p["surface_alt"])

    def _kv_table(rows, col_widths):
        return Table(
            rows,
            colWidths=col_widths,
            style=TableStyle([
                ("GRID", (0, 0), (-1, -1), 0.45, grid_color),
                ("BACKGROUND", (0, 0), (-1, -1), surface_color),
                ("BACKGROUND", (0, 0), (0, -1), surface_alt_color),
                ("BACKGROUND", (2, 0), (2, -1), surface_alt_color),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]),
        )

    inv = report.product_details
    w = report.warranty_validity
    el = report.preliminary_eligibility

    # SECTION 1 — DOCUMENT HEADER
    story = [
        Table(
            [
                [
                    Paragraph("CLAIMPILOT AI  |  WARRANTY CLAIM REPORT", kicker),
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
                        f"<b>Theme:</b> {norm_theme.title()} &nbsp;|&nbsp; "
                        f"<b>Mode:</b> {'DEMO FIXTURE' if report.is_demo else ('SYNTHETIC (LIVE)' if report.is_synthetic_sample else 'LIVE')}",
                        h_meta,
                    ),
                ],
            ],
            colWidths=[116 * mm, 62 * mm],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(p["header_bg"])),
                ("LINEBELOW", (0, -1), (-1, -1), 2.5, colors.HexColor(p["accent_bar"])),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, 0), 10),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 11),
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
        c_rows = [
            [Paragraph("Name", cell_lbl), Paragraph(_safe(claimant.get("full_name")), cell),
             Paragraph("Email", cell_lbl), Paragraph(_safe(claimant.get("email")), cell)],
            [Paragraph("Contact", cell_lbl), Paragraph(_safe(claimant.get("phone"), "Not supplied"), cell),
             Paragraph("Country / Region", cell_lbl), Paragraph(_safe(claimant.get("country"), "India"), cell)],
        ]
    else:
        c_rows = [[
            Paragraph("Name", cell_lbl), Paragraph("Guest session (not supplied)", cell),
            Paragraph("Country / Region", cell_lbl), Paragraph(_safe(inv.country_region, "India"), cell),
        ]]
    story.append(_kv_table(c_rows, [28 * mm, 61 * mm, 30 * mm, 59 * mm]))

    # SECTION 3 — PRODUCT & PURCHASE INFORMATION
    price_str = f"{inv.currency or 'INR'} {inv.purchase_price:,.2f}" if inv.purchase_price is not None else "Not confirmed"
    story.append(Paragraph("3. PRODUCT &amp; PURCHASE INFORMATION", sec_h))
    story.append(_kv_table(
        [
            [Paragraph("Product Name", cell_lbl), Paragraph(_safe(inv.product_name), cell),
             Paragraph("Brand", cell_lbl), Paragraph(_safe(inv.manufacturer or inv.brand), cell)],
            [Paragraph("Model Number", cell_lbl), Paragraph(_safe(inv.model_number), cell),
             Paragraph("Serial / IMEI", cell_lbl), Paragraph(_safe(inv.serial_number, "Not provided"), cell)],
            [Paragraph("Category", cell_lbl), Paragraph(_safe(inv.product_category, "Not specified"), cell),
             Paragraph("Seller", cell_lbl), Paragraph(_safe(inv.seller_name), cell)],
            [Paragraph("Invoice Number", cell_lbl), Paragraph(_safe(inv.invoice_number), cell),
             Paragraph("Purchase Date", cell_lbl), Paragraph(_safe(inv.purchase_date), cell)],
            [Paragraph("Purchase Price", cell_lbl), Paragraph(_safe(price_str), cell),
             Paragraph("Currency", cell_lbl), Paragraph(_safe(inv.currency, "INR"), cell)],
        ],
        [30 * mm, 59 * mm, 30 * mm, 59 * mm],
    ))

    # SECTION 4 — WARRANTY INFORMATION
    story.append(Paragraph("4. WARRANTY INFORMATION", sec_h))
    story.append(_kv_table(
        [
            [Paragraph("Warranty Provider", cell_lbl), Paragraph(_safe(inv.warranty_provider or inv.brand), cell),
             Paragraph("Warranty Type", cell_lbl), Paragraph("Standard Manufacturer" + (" + Extended noted" if inv.extended_warranty_info else ""), cell)],
            [Paragraph("Start Date", cell_lbl), Paragraph(_safe(w.start_date, "Unknown"), cell),
             Paragraph("Duration", cell_lbl), Paragraph(_safe(w.duration_label, "Unverified"), cell)],
            [Paragraph("Expiry Date", cell_lbl), Paragraph(_safe(w.end_date, "Unknown"), cell),
             Paragraph("Current Status", cell_lbl), Paragraph(f"<b>{_safe(w.status)}</b>" + (" (Provisional)" if w.is_provisional else ""), cell)],
        ],
        [32 * mm, 57 * mm, 30 * mm, 59 * mm],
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
            [Paragraph("Potentially Covered Conditions", th_style), Paragraph("Potential Exclusions", th_style)],
            [Paragraph(cov_txt, cell), Paragraph(exc_txt, cell)],
        ],
        colWidths=[89 * mm, 89 * mm],
        style=TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.45, grid_color),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(p["th_bg"])),
            ("BACKGROUND", (0, 1), (-1, -1), surface_color),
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
        ck_rows = [[Paragraph("Document / Item", th_style), Paragraph("Status", th_style), Paragraph("Purpose", th_style)]]
        for item in report.evidence_checklist:
            ck_rows.append([
                Paragraph(_safe(item.label), cell),
                Paragraph(_safe(item.status.replace("_", " ").title()), cell),
                Paragraph(_safe(item.why_it_matters), small),
            ])
        story.append(Table(
            ck_rows,
            colWidths=[58 * mm, 30 * mm, 90 * mm],
            repeatRows=1,
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(p["th_bg"])),
                ("BACKGROUND", (0, 1), (-1, -1), surface_color),
                ("GRID", (0, 0), (-1, -1), 0.35, grid_color),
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
                f"<link href='{safe_u}' color='{p['link']}'>{safe_u}</link>",
                small,
            ))
            story.append(Spacer(1, 2.5))
    else:
        story.append(Paragraph("No external policy URLs were retrieved during this investigation.", small))

    # SECTION 11 — DISCLAIMER
    story.append(Spacer(1, 8))
    story.append(Paragraph(f"<b>11. DISCLAIMER:</b> {_safe(report.disclaimer)}", warn))

    doc.build(
        story,
        onFirstPage=_paint_page_bg,
        onLaterPages=_paint_page_bg,
        canvasmaker=_make_canvas_class(p),
    )
    return buf.getvalue()
