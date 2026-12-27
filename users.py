"""User profile, preferences, and personalized dashboard summary API."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Dish, Order, Restaurant, User
from app.schemas.schemas import UserProfileUpdateRequest, UserResponse
from app.services.commerce import serialize_cart
from app.services.food_intelligence import get_personalized_recommendations
from app.services.location_service import check_restaurant_discovery_visibility, resolve_customer_location
from app.services.loyalty import get_available_coupons_for_user

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("/profile", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@router.put("/profile", response_model=UserResponse)
@router.put("/preferences", response_model=UserResponse)
def update_profile(
    payload: UserProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = payload.model_dump(exclude_unset=True)
    if "allergens" in data and data["allergens"] is not None:
        data["allergens"] = [a.strip().lower() for a in data["allergens"] if a.strip()]
    if data.get("health_consent") is False:
        data["health_sensitivities"] = []
    elif "health_sensitivities" in data and not data.get("health_consent", current_user.health_consent):
        data["health_sensitivities"] = []

    for key, val in data.items():
        setattr(current_user, key, val)

    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.get("/dashboard")
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    cart = serialize_cart(db, current_user)
    recs = get_personalized_recommendations(db, current_user, limit=6)
    cust_loc = resolve_customer_location(
        delivery_address=current_user.delivery_address,
        city=current_user.city,
        latitude=current_user.latitude,
        longitude=current_user.longitude,
    )
    all_active_rests = db.query(Restaurant).filter(Restaurant.is_active == True).all()  # noqa: E712
    restaurants_with_elig = []
    all_visible_ids = set()
    for r in all_active_rests:
        elig = check_restaurant_discovery_visibility(r, cust_loc)
        if elig["show_in_discovery"]:
            all_visible_ids.add(r.id)
            restaurants_with_elig.append((r, elig))
    restaurants_with_elig.sort(
        key=lambda pair: (
            0 if pair[1]["delivery_status"] == "verified_available" else 1,
            pair[1]["distance_km"] if pair[1]["distance_km"] is not None else 999999.0,
            -(pair[0].rating or 0),
        )
    )
    restaurants_with_elig = restaurants_with_elig[:6]
    # Keep recommendations aligned with visible discovery restaurants for the customer's location
    deliverable_rest_ids = all_visible_ids
    if cust_loc.get("has_location"):
        recs = [d for d in recs if d.get("restaurant_id") in all_visible_ids]
    active_orders = (
        db.query(Order)
        .filter(Order.user_id == current_user.id, Order.status.in_(["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"]))
        .order_by(Order.created_at.desc())
        .all()
    )
    all_orders = (
        db.query(Order)
        .filter(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
        .limit(10)
        .all()
    )
    recent_dishes = []
    seen = set()
    for o in all_orders:
        for item in (o.items_snapshot or []):
            did = item.get("dish_id")
            if did and did not in seen:
                seen.add(did)
                recent_dishes.append(item)
            if len(recent_dishes) >= 6:
                break

    coupons = get_available_coupons_for_user(db, current_user)
    total_spent = round(sum(o.total_amount for o in all_orders if o.status != "CANCELLED"), 2)
    next_milestone = settings.MILESTONE_ORDER_COUNT - (current_user.completed_orders_count % settings.MILESTONE_ORDER_COUNT)

    return {
        "user": UserResponse.model_validate(current_user).model_dump(),
        "ai_mode": settings.resolved_ai_provider,
        "dataset_loaded": db.query(Dish).count() > 0,
        "restaurant_count": db.query(Restaurant).count(),
        "dish_count": db.query(Dish).filter(Dish.is_hidden_duplicate == False).count(),  # noqa: E712
        "recommended_dishes": recs,
        "available_restaurants": [
            {
                "id": r.id,
                "name": r.name,
                "city": r.city,
                "cuisines": r.cuisines,
                "rating": r.rating,
                "is_open": r.is_open,
                "is_veg_only": r.is_veg_only,
                "is_jain_friendly": r.is_jain_friendly,
                "avg_delivery_time_min": r.avg_delivery_time_min,
                "distance_km": elig["distance_km"],
                "delivery_status": elig["delivery_status"],
                "image_url": r.image_url,
                "dish_count": db.query(Dish).filter(Dish.restaurant_id == r.id, Dish.is_hidden_duplicate == False).count(),  # noqa: E712
            }
            for r, elig in restaurants_with_elig
        ],
        "delivery_location": {
            "label": cust_loc.get("label") or "",
            "has_location": bool(cust_loc.get("has_location")),
            "source": cust_loc.get("source") or "missing",
            "deliverable_restaurant_count": len(deliverable_rest_ids),
        },
        "recently_ordered_dishes": recent_dishes,
        "cart": cart,
        "active_orders": [
            {
                "id": o.id,
                "restaurant_name": o.restaurant_name,
                "status": o.status,
                "total_amount": o.total_amount,
                "created_at": o.created_at.isoformat(),
            }
            for o in active_orders
        ],
        "loyalty": {
            "points": current_user.loyalty_points,
            "completed_orders": current_user.completed_orders_count,
            "orders_until_next_milestone": next_milestone,
            "milestone_target": settings.MILESTONE_ORDER_COUNT,
        },
        "available_discounts": coupons[:4],
        "budget_summary": {
            "default_budget": current_user.default_budget,
            "recent_spend_total": total_spent,
            "active_cart_total": cart["pricing"]["total_amount"],
        },
    }
