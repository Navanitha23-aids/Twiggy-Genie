"""Loyalty points, coupons, milestone progress, and reward history API."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import RewardTransaction, User
from app.services.loyalty import calculate_coupon_discount, get_available_coupons_for_user

router = APIRouter(prefix="/api/rewards", tags=["Rewards & Loyalty"])


@router.get("")
def get_rewards_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    txs = (
        db.query(RewardTransaction)
        .filter(RewardTransaction.user_id == current_user.id)
        .order_by(RewardTransaction.created_at.desc())
        .all()
    )
    coupons = get_available_coupons_for_user(db, current_user)
    target = settings.MILESTONE_ORDER_COUNT
    progress = current_user.completed_orders_count % target
    return {
        "loyalty_points": current_user.loyalty_points,
        "completed_orders_count": current_user.completed_orders_count,
        "milestone_target": target,
        "milestone_progress": progress,
        "orders_until_next_coupon": target - progress,
        "milestone_coupon_value": settings.MILESTONE_COUPON_DISCOUNT,
        "coupons": coupons,
        "history": [
            {
                "id": t.id,
                "order_id": t.order_id,
                "points_delta": t.points_delta,
                "reason": t.reason,
                "transaction_type": t.transaction_type,
                "created_at": t.created_at.isoformat(),
            }
            for t in txs
        ],
    }


@router.get("/coupons")
def list_coupons(
    subtotal: float = Query(default=0.0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {"coupons": get_available_coupons_for_user(db, current_user, subtotal=subtotal)}


@router.get("/apply-preview")
def apply_coupon_preview(
    code: str = Query(...),
    subtotal: float = Query(..., ge=0),
    delivery_fee: float = Query(default=35.0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    discount, applied_code, notes = calculate_coupon_discount(db, current_user, subtotal, delivery_fee, code)
    return {
        "applied": applied_code is not None,
        "coupon_code": applied_code,
        "discount_amount": discount,
        "notes": notes,
    }
