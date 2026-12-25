from __future__ import annotations

from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth_deps import get_current_user
from app.db.database import get_db
from app.db.models import Claim, Document, Product, User
from app.routes.products import serialize_product

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    products = db.execute(
        select(Product).where(Product.user_id == user.id, Product.is_archived.is_(False))
    ).scalars().all()
    claims = db.execute(
        select(Claim).where(Claim.user_id == user.id).order_by(Claim.updated_at.desc())
    ).scalars().all()
    docs = db.execute(select(Document).where(Document.user_id == user.id)).scalars().all()

    doc_counts = Counter(d.product_id for d in docs if d.product_id)
    claim_counts = Counter(c.product_id for c in claims if c.product_id)
    serialized_products = [
        serialize_product(p, doc_count=doc_counts.get(p.id, 0), claim_count=claim_counts.get(p.id, 0))
        for p in products
    ]

    active_count = sum(1 for p in serialized_products if p["warranty_status"] == "Active")
    expired_count = sum(1 for p in serialized_products if p["warranty_status"] == "Expired")
    expiring_soon = [
        p for p in serialized_products
        if p["expiring_bucket"] in {"expiring_7d", "expiring_30d", "expiring_90d"}
    ]
    expiring_soon.sort(key=lambda x: x["days_remaining"] if x["days_remaining"] is not None else 9999)

    open_statuses = {
        "draft",
        "investigation_in_progress",
        "additional_evidence_required",
        "assessment_completed",
        "claim_package_prepared",
        "submitted_by_user",
        "awaiting_manufacturer_response",
        "rejected",
    }
    open_claims = sum(1 for c in claims if c.claim_status in open_statuses)
    resolved_claims = sum(1 for c in claims if c.claim_status in {"resolved", "accepted"})

    category_counts = Counter(p["category"] or "Other" for p in serialized_products)
    status_counts = Counter(c.claim_status for c in claims)

    # Smart recommendations derived strictly from real user records
    recommendations = []
    for p in expiring_soon[:2]:
        if p["days_remaining"] is not None and p["days_remaining"] <= 30:
            recommendations.append({
                "type": "expiry",
                "title": f"{p['product_name']} expires in {p['days_remaining']} day(s)",
                "detail": "Check for any pending issues before standard warranty ends.",
                "target": f"/products/{p['id']}",
            })
    for c in claims[:3]:
        if c.claim_status == "additional_evidence_required":
            recommendations.append({
                "type": "evidence",
                "title": f"Claim {c.claim_reference} needs additional evidence",
                "detail": "Upload missing documents or clarify damage history to strengthen your assessment.",
                "target": f"/claims/{c.id}",
            })
        elif c.claim_status == "draft":
            recommendations.append({
                "type": "draft",
                "title": f"Finish draft claim {c.claim_reference}",
                "detail": "Launch the AI agent to investigate policy coverage and prepare documents.",
                "target": f"/claims/{c.id}",
            })
    for p in serialized_products[:3]:
        if p["document_count"] == 0:
            recommendations.append({
                "type": "document",
                "title": f"Add invoice or warranty certificate for {p['product_name']}",
                "detail": "Keeping proof of purchase ready avoids delays when filing a claim.",
                "target": f"/products/{p['id']}",
            })
            break

    recent_claims = [
        {
            "id": c.id,
            "claim_reference": c.claim_reference,
            "issue_description": c.issue_description[:140],
            "claim_status": c.claim_status,
            "warranty_status": c.warranty_status,
            "preliminary_eligibility": c.preliminary_eligibility,
            "updated_at": c.updated_at.isoformat(),
        }
        for c in claims[:5]
    ]

    return {
        "counts": {
            "total_products": len(serialized_products),
            "active_warranties": active_count,
            "expiring_soon": len(expiring_soon),
            "expired_warranties": expired_count,
            "open_claims": open_claims,
            "resolved_claims": resolved_claims,
            "total_documents": len(docs),
        },
        "expiring_products": expiring_soon[:6],
        "recent_claims": recent_claims,
        "category_distribution": [{"name": k, "count": v} for k, v in category_counts.most_common()],
        "claim_status_distribution": [{"name": k, "count": v} for k, v in status_counts.most_common()],
        "recommendations": recommendations[:5],
    }
