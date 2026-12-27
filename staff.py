"""Restaurant Staff API — strictly scoped to the staff member's assigned restaurant."""

import secrets
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.orders import serialize_order
from app.core.security import assert_restaurant_staff_access, effective_role, require_staff_or_admin
from app.database.session import get_db
from app.models.models import Dish, Order, Restaurant, User
from app.schemas.schemas import (
    DeliveryOtpVerifyRequest,
    DishCreateRequest,
    DishUpdateRequest,
    OrderStatusUpdateRequest,
    RestaurantUpdateRequest,
    StaffDeliveryClaimRequest,
)
from app.services.commerce import (
    ALLOWED_ORDER_TRANSITIONS,
    confirm_delivery_with_otp,
    staff_claim_delivery,
    update_order_status_by_actor,
)

router = APIRouter(prefix="/api/staff", tags=["Restaurant Staff"])


def _resolve_target_restaurant(current_user: User, restaurant_id: Optional[str] = None) -> str:
    role = effective_role(current_user)
    if role == "admin":
        rid = restaurant_id or current_user.assigned_restaurant_id
        if not rid:
            raise HTTPException(status_code=400, detail="Admin must specify restaurant_id.")
        return rid
    if not current_user.assigned_restaurant_id:
        raise HTTPException(status_code=403, detail="Your staff account is not assigned to any restaurant.")
    if restaurant_id and restaurant_id != current_user.assigned_restaurant_id:
        raise HTTPException(
            status_code=403,
            detail="Forbidden: you can only access your assigned restaurant.",
        )
    return current_user.assigned_restaurant_id


@router.get("/dashboard")
def staff_dashboard(
    restaurant_id: Optional[str] = Query(default=None),
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    rid = _resolve_target_restaurant(current_user, restaurant_id)
    rest = db.query(Restaurant).filter(Restaurant.id == rid).first()
    if not rest:
        raise HTTPException(status_code=404, detail="Assigned restaurant not found.")

    orders = db.query(Order).filter(Order.restaurant_id == rid).order_by(Order.created_at.desc()).all()
    counts = {
        "PLACED": 0,
        "ACCEPTED": 0,
        "PREPARING": 0,
        "OUT_FOR_DELIVERY": 0,
        "AWAITING_CONFIRMATION": 0,
        "DISPUTED": 0,
        "DELIVERED": 0,
        "CANCELLED": 0,
        "REJECTED": 0,
    }
    revenue = 0.0
    for o in orders:
        counts[o.status] = counts.get(o.status, 0) + 1
        if o.status == "DELIVERED":
            revenue += o.total_amount

    dishes = db.query(Dish).filter(Dish.restaurant_id == rid, Dish.is_hidden_duplicate == False).all()  # noqa: E712
    return {
        "restaurant": {
            "id": rest.id,
            "name": rest.name,
            "city": rest.city,
            "address": rest.address,
            "latitude": rest.latitude,
            "longitude": rest.longitude,
            "delivery_radius_km": rest.delivery_radius_km,
            "serviceable_areas": rest.serviceable_areas or [],
            "cuisines": rest.cuisines or [],
            "is_open": rest.is_open,
            "delivery_fee": rest.delivery_fee,
            "image_url": rest.image_url,
            "description": rest.description or "",
            "rating": rest.rating,
        },
        "order_counts": counts,
        "total_orders": len(orders),
        "delivered_revenue": round(revenue, 2),
        "dish_count": len(dishes),
        "available_dish_count": sum(1 for d in dishes if d.is_available),
        "allowed_transitions": ALLOWED_ORDER_TRANSITIONS,
    }


@router.get("/orders")
def staff_list_orders(
    status: Optional[str] = Query(default=None),
    restaurant_id: Optional[str] = Query(default=None),
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    rid = _resolve_target_restaurant(current_user, restaurant_id)
    q = db.query(Order).filter(Order.restaurant_id == rid)
    if status:
        q = q.filter(Order.status == status.upper().strip())
    orders = q.order_by(Order.created_at.desc()).all()
    return {
        "restaurant_id": rid,
        "orders": [serialize_order(db, o, include_audit=True) for o in orders],
        "count": len(orders),
    }


@router.get("/orders/{order_id}")
def staff_get_order(
    order_id: str,
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    assert_restaurant_staff_access(current_user, order.restaurant_id)
    return serialize_order(db, order, include_audit=True)


@router.post("/orders/{order_id}/status")
def staff_update_order_status(
    order_id: str,
    payload: OrderStatusUpdateRequest,
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    result = update_order_status_by_actor(
        db,
        current_user,
        order_id,
        new_status=payload.status,
        note=payload.note or "",
    )
    return {
        "order": serialize_order(db, result["order"], include_audit=True, viewer=current_user),
        "rewards": result["reward_result"],
    }


@router.post("/orders/{order_id}/claim-delivered")
def staff_claim_order_delivered(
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


@router.post("/orders/{order_id}/confirm-delivery-otp")
def staff_verify_delivery_otp(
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


@router.patch("/restaurant")
def staff_update_restaurant(
    payload: RestaurantUpdateRequest,
    restaurant_id: Optional[str] = Query(default=None),
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    rid = _resolve_target_restaurant(current_user, restaurant_id)
    rest = db.query(Restaurant).filter(Restaurant.id == rid).first()
    if not rest:
        raise HTTPException(status_code=404, detail="Restaurant not found.")

    data = payload.model_dump(exclude_unset=True)
    # Staff cannot deactivate/delete the entire restaurant from the platform (admin-only)
    if effective_role(current_user) != "admin":
        data.pop("is_active", None)
    for k, v in data.items():
        setattr(rest, k, v)
    db.commit()
    db.refresh(rest)
    return {
        "id": rest.id,
        "name": rest.name,
        "is_open": rest.is_open,
        "description": rest.description,
        "delivery_fee": rest.delivery_fee,
        "avg_prep_time_min": rest.avg_prep_time_min,
        "avg_delivery_time_min": rest.avg_delivery_time_min,
        "latitude": rest.latitude,
        "longitude": rest.longitude,
        "delivery_radius_km": rest.delivery_radius_km,
        "serviceable_areas": rest.serviceable_areas or [],
        "image_url": rest.image_url,
    }


@router.get("/menu")
def staff_get_menu(
    restaurant_id: Optional[str] = Query(default=None),
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    rid = _resolve_target_restaurant(current_user, restaurant_id)
    dishes = db.query(Dish).filter(Dish.restaurant_id == rid, Dish.is_hidden_duplicate == False).order_by(Dish.name).all()  # noqa: E712
    return {
        "restaurant_id": rid,
        "dishes": [
            {
                "id": d.id,
                "restaurant_id": d.restaurant_id,
                "name": d.name,
                "description": d.description or "",
                "category": d.category,
                "cuisine": d.cuisine,
                "price": d.price,
                "dietary_type": d.dietary_type,
                "is_jain_friendly": d.is_jain_friendly,
                "allergens": d.allergens,
                "allergens_declared": d.allergens_declared,
                "spice_level": d.spice_level,
                "prep_time_min": d.prep_time_min,
                "is_available": d.is_available,
                "rating": d.rating,
                "image_url": d.image_url,
            }
            for d in dishes
        ],
        "count": len(dishes),
    }


@router.post("/menu/dishes", status_code=201)
def staff_create_dish(
    payload: DishCreateRequest,
    restaurant_id: Optional[str] = Query(default=None),
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    rid = _resolve_target_restaurant(current_user, restaurant_id)
    rest = db.query(Restaurant).filter(Restaurant.id == rid).first()
    if not rest:
        raise HTTPException(status_code=404, detail="Restaurant not found.")

    dish_id = (payload.id or f"D{secrets.token_hex(3).upper()}").strip()
    if db.query(Dish).filter(Dish.id == dish_id).first():
        raise HTTPException(status_code=409, detail=f"Dish ID '{dish_id}' already exists.")

    dish = Dish(
        id=dish_id,
        restaurant_id=rid,
        name=payload.name.strip(),
        description=payload.description.strip(),
        category=payload.category,
        cuisine=payload.cuisine or (rest.cuisines[0] if rest.cuisines else None),
        price=payload.price,
        dietary_type=payload.dietary_type,
        is_jain_friendly=payload.is_jain_friendly,
        allergens=payload.allergens if payload.allergens_declared else None,
        allergens_declared=payload.allergens_declared,
        spice_level=payload.spice_level,
        prep_time_min=payload.prep_time_min,
        is_available=payload.is_available,
        image_url=payload.image_url,
    )
    db.add(dish)
    db.commit()
    db.refresh(dish)
    return {
        "id": dish.id,
        "restaurant_id": dish.restaurant_id,
        "name": dish.name,
        "price": dish.price,
        "dietary_type": dish.dietary_type,
        "is_jain_friendly": dish.is_jain_friendly,
        "allergens": dish.allergens,
        "allergens_declared": dish.allergens_declared,
        "spice_level": dish.spice_level,
        "is_available": dish.is_available,
        "image_url": dish.image_url,
    }


@router.put("/menu/dishes/{dish_id}")
def staff_update_dish(
    dish_id: str,
    payload: DishUpdateRequest,
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    dish = db.query(Dish).filter(Dish.id == dish_id).first()
    if not dish:
        raise HTTPException(status_code=404, detail="Dish not found.")
    assert_restaurant_staff_access(current_user, dish.restaurant_id)

    data = payload.model_dump(exclude_unset=True)
    if data.get("allergens_declared") is False:
        data["allergens"] = None
    for k, v in data.items():
        setattr(dish, k, v)
    db.commit()
    db.refresh(dish)
    return {
        "id": dish.id,
        "restaurant_id": dish.restaurant_id,
        "name": dish.name,
        "price": dish.price,
        "dietary_type": dish.dietary_type,
        "is_jain_friendly": dish.is_jain_friendly,
        "allergens": dish.allergens,
        "allergens_declared": dish.allergens_declared,
        "spice_level": dish.spice_level,
        "is_available": dish.is_available,
        "image_url": dish.image_url,
    }


@router.delete("/menu/dishes/{dish_id}")
def staff_delete_dish(
    dish_id: str,
    current_user: User = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
):
    dish = db.query(Dish).filter(Dish.id == dish_id).first()
    if not dish:
        raise HTTPException(status_code=404, detail="Dish not found.")
    assert_restaurant_staff_access(current_user, dish.restaurant_id)
    db.delete(dish)
    db.commit()
    return {"ok": True, "deleted_dish_id": dish_id}
