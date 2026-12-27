"""Order preview, placement, OTP-protected two-sided delivery confirmation, disputes, tracking, and wellness API."""

from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import (
    assert_order_read_access,
    effective_role,
    get_current_user,
    require_staff_or_admin,
)
from app.database.session import get_db
from app.models.models import DeliveryDispute, Dish, Order, OrderAuditLog, Review, User
from app.schemas.schemas import (
    CancelOrderRequest,
    DeliveryDisputeCreateRequest,
    DeliveryOtpVerifyRequest,
    OrderStatusUpdateRequest,
    PlaceOrderRequest,
    PreviewOrderRequest,
    StaffDeliveryClaimRequest,
)
from app.services.commerce import (
    OTP_VISIBLE_STATUSES,
    advance_order_status,
    cancel_order as svc_cancel_order,
    confirm_delivery_with_otp,
    customer_confirm_delivery,
    ensure_order_otp,
    open_delivery_dispute,
    place_order as svc_place_order,
    preview_order as svc_preview_order,
    staff_claim_delivery,
    update_order_status_by_actor,
)
from app.services.wellness import generate_after_meal_reminders

router = APIRouter(prefix="/api/orders", tags=["Orders"])


def serialize_dispute(d: DeliveryDispute) -> dict:
    return {
        "id": d.id,
        "order_id": d.order_id,
        "user_id": d.user_id,
        "restaurant_id": d.restaurant_id,
        "dispute_type": d.dispute_type,
        "customer_report": d.customer_report,
        "staff_delivery_claim": d.staff_delivery_claim,
        "status": d.status,
        "admin_resolution_note": d.admin_resolution_note,
        "resolved_by_user_id": d.resolved_by_user_id,
        "resolved_at": d.resolved_at.isoformat() if d.resolved_at else None,
        "created_at": d.created_at.isoformat(),
        "updated_at": d.updated_at.isoformat(),
    }


def serialize_order(
    db: Session,
    order: Order,
    include_audit: bool = False,
    viewer: Optional[User] = None,
) -> dict:
    has_review = db.query(Review).filter(Review.order_id == order.id).first() is not None
    raw_items = order.items_snapshot or []
    enriched_items = []
    for item in raw_items:
        it = dict(item)
        if not it.get("image_url") and it.get("dish_id"):
            d = db.query(Dish.image_url).filter(Dish.id == it["dish_id"]).first()
            if d and d[0]:
                it["image_url"] = d[0]
        enriched_items.append(it)

    # SECURITY: Expose delivery_otp ONLY to the authenticated order owner while active & unverified.
    # NEVER expose delivery_otp to restaurant_staff, admin, or any other customer!
    delivery_otp = None
    if (
        viewer is not None
        and viewer.id == order.user_id
        and order.status in OTP_VISIBLE_STATUSES
        and not order.delivery_otp_verified
    ):
        if not order.delivery_otp_hash:
            ensure_order_otp(db, order)
            db.commit()
        delivery_otp = order.delivery_otp_code

    disputes = (
        db.query(DeliveryDispute)
        .filter(DeliveryDispute.order_id == order.id)
        .order_by(DeliveryDispute.created_at.desc())
        .all()
    )

    data = {
        "id": order.id,
        "user_id": order.user_id,
        "restaurant_id": order.restaurant_id,
        "restaurant_name": order.restaurant_name,
        "status": order.status,
        "delivery_otp": delivery_otp,
        "delivery_otp_verified": bool(order.delivery_otp_verified),
        "delivery_otp_verified_at": order.delivery_otp_verified_at.isoformat() if order.delivery_otp_verified_at else None,
        "delivery_otp_attempts": order.delivery_otp_attempts or 0,
        "delivery_otp_locked": bool(order.delivery_otp_locked),
        "staff_delivery_claimed_at": order.staff_delivery_claimed_at.isoformat() if order.staff_delivery_claimed_at else None,
        "staff_delivery_claim_note": order.staff_delivery_claim_note,
        "disputes": [serialize_dispute(d) for d in disputes],
        "items_snapshot": enriched_items,
        "subtotal": order.subtotal,
        "customization_total": order.customization_total,
        "delivery_fee": order.delivery_fee,
        "discount_amount": order.discount_amount,
        "coupon_code": order.coupon_code,
        "tax_amount": order.tax_amount,
        "total_amount": order.total_amount,
        "delivery_address": order.delivery_address,
        "special_instructions": order.special_instructions or "",
        "status_history": order.status_history or [],
        "eaten_marked": order.eaten_marked,
        "eaten_at": order.eaten_at.isoformat() if order.eaten_at else None,
        "wellness_reminders": order.wellness_reminders,
        "cancelled_at": order.cancelled_at.isoformat() if order.cancelled_at else None,
        "cancel_reason": order.cancel_reason,
        "has_review": has_review,
        "created_at": order.created_at.isoformat(),
        "updated_at": order.updated_at.isoformat(),
    }
    if include_audit:
        logs = (
            db.query(OrderAuditLog)
            .filter(OrderAuditLog.order_id == order.id)
            .order_by(OrderAuditLog.created_at.asc())
            .all()
        )
        data["audit_logs"] = [
            {
                "id": l.id,
                "actor_user_id": l.actor_user_id,
                "actor_role": l.actor_role,
                "actor_email": l.actor_email,
                "from_status": l.from_status,
                "to_status": l.to_status,
                "action": l.action,
                "note": l.note,
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ]
    return data


@router.post("/preview")
def preview_order(
    payload: PreviewOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return svc_preview_order(
        db,
        current_user,
        coupon_code=payload.coupon_code,
        delivery_address=payload.delivery_address,
        city=payload.city,
        customer_lat=payload.customer_lat,
        customer_lng=payload.customer_lng,
    )


@router.post("/place")
def place_order(
    payload: PlaceOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = svc_place_order(
        db,
        current_user,
        confirmation_id=payload.confirmation_id,
        special_instructions=payload.special_instructions or "",
        idempotency_key=payload.idempotency_key,
        customer_lat=payload.customer_lat,
        customer_lng=payload.customer_lng,
    )
    return serialize_order(db, order, viewer=current_user)


@router.get("")
def list_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    orders = (
        db.query(Order)
        .filter(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
        .all()
    )
    return {"orders": [serialize_order(db, o, viewer=current_user) for o in orders], "count": len(orders)}


@router.get("/{order_id}")
@router.get("/{order_id}/track")
def get_order(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    assert_order_read_access(current_user, order)
    role = effective_role(current_user)
    return serialize_order(db, order, include_audit=(role in ("restaurant_staff", "admin")), viewer=current_user)


@router.post("/{order_id}/advance")
def advance_order(
    order_id: str,
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    result = advance_order_status(db, current_user, order_id)
    return {
        "order": serialize_order(db, result["order"], include_audit=True, viewer=current_user),
        "rewards": result["reward_result"],
    }


@router.post("/{order_id}/status")
def update_order_status(
    order_id: str,
    payload: OrderStatusUpdateRequest,
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    result = update_order_status_by_actor(
        db, current_user, order_id, new_status=payload.status, note=payload.note or ""
    )
    return {
        "order": serialize_order(db, result["order"], include_audit=True, viewer=current_user),
        "rewards": result["reward_result"],
    }


@router.post("/{order_id}/claim-delivered")
def claim_delivered(
    order_id: str,
    payload: StaffDeliveryClaimRequest = StaffDeliveryClaimRequest(),
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    result = staff_claim_delivery(db, current_user, order_id, note=payload.note or "")
    return {
        "order": serialize_order(db, result["order"], include_audit=True, viewer=current_user),
        "rewards": result["reward_result"],
    }


@router.post("/{order_id}/confirm-delivery-otp")
def verify_delivery_otp(
    order_id: str,
    payload: DeliveryOtpVerifyRequest,
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    result = confirm_delivery_with_otp(db, current_user, order_id, otp=payload.otp, note=payload.note or "")
    return {
        "order": serialize_order(db, result["order"], include_audit=True, viewer=current_user),
        "rewards": result["reward_result"],
    }


@router.post("/{order_id}/customer-confirm")
def customer_confirm_order(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = customer_confirm_delivery(db, current_user, order_id)
    return {
        "order": serialize_order(db, result["order"], viewer=current_user),
        "rewards": result["reward_result"],
    }


@router.post("/{order_id}/disputes", status_code=201)
def create_dispute(
    order_id: str,
    payload: DeliveryDisputeCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = open_delivery_dispute(
        db,
        current_user,
        order_id,
        dispute_type=payload.dispute_type,
        customer_report=payload.customer_report,
    )
    return {
        "order": serialize_order(db, result["order"], viewer=current_user),
        "dispute": serialize_dispute(result["dispute"]),
    }


@router.post("/{order_id}/cancel")
def cancel_order(
    order_id: str,
    payload: CancelOrderRequest = CancelOrderRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = svc_cancel_order(db, current_user, order_id, reason=payload.reason or "Cancelled by user")
    return serialize_order(db, order, viewer=current_user)


@router.post("/{order_id}/mark-eaten")
def mark_order_eaten(
    order_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id, Order.user_id == current_user.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.status != "DELIVERED":
        raise HTTPException(status_code=400, detail="Only delivered orders can be marked as eaten.")
    order.eaten_marked = True
    order.eaten_at = datetime.now(timezone.utc)
    order.wellness_reminders = generate_after_meal_reminders(order)
    db.commit()
    db.refresh(order)
    return serialize_order(db, order, viewer=current_user)
