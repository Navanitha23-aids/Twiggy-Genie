"""Admin platform management API — strictly restricted to Admin role."""

import secrets
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.orders import serialize_dispute, serialize_order
from app.core.security import effective_role, hash_password, require_admin
from app.database.session import get_db
from app.models.models import (
    Cart,
    DatasetImportLog,
    DeliveryDispute,
    Dish,
    Order,
    OrderAuditLog,
    Restaurant,
    Review,
    User,
)
from app.schemas.schemas import (
    AdminCreateUserRequest,
    AdminRoleUpdateRequest,
    DishCreateRequest,
    DishUpdateRequest,
    DisputeResolveRequest,
    OrderStatusUpdateRequest,
    RestaurantCreateRequest,
    RestaurantUpdateRequest,
    UserResponse,
)
from app.services.commerce import resolve_delivery_dispute, update_order_status_by_actor
from app.utils.dataset_importer import import_dataset_directory

router = APIRouter(prefix="/api/admin", tags=["Admin & Platform Management"])


@router.get("/overview")
def admin_overview(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    users = db.query(User).all()
    orders = db.query(Order).all()
    status_counts = {}
    revenue = 0.0
    for o in orders:
        status_counts[o.status] = status_counts.get(o.status, 0) + 1
        if o.status != "CANCELLED" and o.status != "REJECTED":
            revenue += o.total_amount

    recent_audits = (
        db.query(OrderAuditLog)
        .order_by(OrderAuditLog.created_at.desc())
        .limit(20)
        .all()
    )
    return {
        "counts": {
            "users": len(users),
            "customers": sum(1 for u in users if effective_role(u) == "customer"),
            "staff": sum(1 for u in users if effective_role(u) == "restaurant_staff"),
            "admins": sum(1 for u in users if effective_role(u) == "admin"),
            "restaurants": db.query(Restaurant).count(),
            "dishes": db.query(Dish).filter(Dish.is_hidden_duplicate == False).count(),  # noqa: E712
            "orders": len(orders),
            "open_disputes": db.query(DeliveryDispute).filter(DeliveryDispute.status.in_(["OPEN", "UNDER_REVIEW"])).count(),
            "reviews": db.query(Review).count(),
        },
        "total_order_value": round(revenue, 2),
        "order_status_breakdown": status_counts,
        "recent_audit_logs": [
            {
                "id": l.id,
                "order_id": l.order_id,
                "actor_email": l.actor_email,
                "actor_role": l.actor_role,
                "from_status": l.from_status,
                "to_status": l.to_status,
                "action": l.action,
                "note": l.note,
                "created_at": l.created_at.isoformat(),
            }
            for l in recent_audits
        ],
    }


@router.get("/users")
def admin_list_users(
    role: Optional[str] = Query(default=None),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(User).order_by(User.id.asc())
    if role:
        q = q.filter(User.role == role.lower().strip())
    users = q.all()
    return {"users": [UserResponse.model_validate(u).model_dump() for u in users], "count": len(users)}


@router.post("/users", status_code=201)
def admin_create_user(
    payload: AdminCreateUserRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    if payload.role == "restaurant_staff":
        if not payload.assigned_restaurant_id:
            raise HTTPException(status_code=400, detail="Staff accounts require assigned_restaurant_id.")
        if not db.query(Restaurant).filter(Restaurant.id == payload.assigned_restaurant_id).first():
            raise HTTPException(status_code=404, detail=f"Restaurant '{payload.assigned_restaurant_id}' not found.")

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        city=payload.city.strip(),
        role=payload.role,
        assigned_restaurant_id=payload.assigned_restaurant_id if payload.role == "restaurant_staff" else None,
        is_admin=(payload.role == "admin"),
    )
    db.add(user)
    db.flush()
    db.add(Cart(user_id=user.id))
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user).model_dump()


@router.patch("/users/{user_id}/role")
def admin_update_user_role(
    user_id: int,
    payload: AdminRoleUpdateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    if payload.role == "restaurant_staff":
        if not payload.assigned_restaurant_id:
            raise HTTPException(status_code=400, detail="assigned_restaurant_id is required for restaurant_staff.")
        if not db.query(Restaurant).filter(Restaurant.id == payload.assigned_restaurant_id).first():
            raise HTTPException(status_code=404, detail=f"Restaurant '{payload.assigned_restaurant_id}' not found.")
        user.assigned_restaurant_id = payload.assigned_restaurant_id
    else:
        user.assigned_restaurant_id = None

    user.role = payload.role
    user.is_admin = payload.role == "admin"
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user).model_dump()


@router.get("/restaurants")
def admin_list_restaurants(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.query(Restaurant).order_by(Restaurant.id.asc()).all()
    return {
        "restaurants": [
            {
                "id": r.id,
                "name": r.name,
                "city": r.city,
                "address": r.address,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "delivery_radius_km": r.delivery_radius_km,
                "serviceable_areas": r.serviceable_areas or [],
                "cuisines": r.cuisines or [],
                "rating": r.rating,
                "is_open": r.is_open,
                "is_active": r.is_active,
                "is_veg_only": r.is_veg_only,
                "is_jain_friendly": r.is_jain_friendly,
                "delivery_fee": r.delivery_fee,
                "image_url": r.image_url,
                "dish_count": db.query(Dish).filter(Dish.restaurant_id == r.id, Dish.is_hidden_duplicate == False).count(),  # noqa: E712
                "order_count": db.query(Order).filter(Order.restaurant_id == r.id).count(),
                "staff_count": db.query(User).filter(User.assigned_restaurant_id == r.id, User.role == "restaurant_staff").count(),
            }
            for r in rows
        ],
        "count": len(rows),
    }


@router.post("/restaurants", status_code=201)
def admin_create_restaurant(
    payload: RestaurantCreateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rid = payload.id.strip()
    if db.query(Restaurant).filter(Restaurant.id == rid).first():
        raise HTTPException(status_code=409, detail=f"Restaurant ID '{rid}' already exists.")
    r = Restaurant(
        id=rid,
        name=payload.name.strip(),
        description=payload.description,
        city=payload.city,
        address=payload.address,
        latitude=payload.latitude,
        longitude=payload.longitude,
        delivery_radius_km=payload.delivery_radius_km,
        serviceable_areas=payload.serviceable_areas,
        cuisines=payload.cuisines,
        is_open=payload.is_open,
        is_veg_only=payload.is_veg_only,
        is_jain_friendly=payload.is_jain_friendly,
        delivery_fee=payload.delivery_fee,
        avg_delivery_time_min=payload.avg_delivery_time_min,
        image_url=payload.image_url,
        is_active=True,
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return {"id": r.id, "name": r.name, "city": r.city, "is_open": r.is_open, "is_active": r.is_active}


@router.put("/restaurants/{restaurant_id}")
def admin_update_restaurant(
    restaurant_id: str,
    payload: RestaurantUpdateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(r, k, v)
    db.commit()
    db.refresh(r)
    return {
        "id": r.id,
        "name": r.name,
        "is_open": r.is_open,
        "is_active": r.is_active,
        "image_url": r.image_url,
        "latitude": r.latitude,
        "longitude": r.longitude,
        "delivery_radius_km": r.delivery_radius_km,
        "serviceable_areas": r.serviceable_areas or [],
    }


@router.post("/restaurants/{restaurant_id}/dishes", status_code=201)
def admin_create_dish(
    restaurant_id: str,
    payload: DishCreateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found.")
    did = (payload.id or f"D{secrets.token_hex(3).upper()}").strip()
    if db.query(Dish).filter(Dish.id == did).first():
        raise HTTPException(status_code=409, detail=f"Dish ID '{did}' already exists.")
    d = Dish(
        id=did,
        restaurant_id=restaurant_id,
        name=payload.name.strip(),
        description=payload.description.strip(),
        category=payload.category,
        cuisine=payload.cuisine or (r.cuisines[0] if r.cuisines else None),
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
    db.add(d)
    db.commit()
    db.refresh(d)
    return {"id": d.id, "restaurant_id": d.restaurant_id, "name": d.name, "price": d.price}


@router.put("/dishes/{dish_id}")
def admin_update_dish(
    dish_id: str,
    payload: DishUpdateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    d = db.query(Dish).filter(Dish.id == dish_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Dish not found.")
    data = payload.model_dump(exclude_unset=True)
    if data.get("allergens_declared") is False:
        data["allergens"] = None
    for k, v in data.items():
        setattr(d, k, v)
    db.commit()
    db.refresh(d)
    return {"id": d.id, "name": d.name, "price": d.price, "is_available": d.is_available}


@router.get("/orders")
def admin_list_orders(
    status: Optional[str] = Query(default=None),
    restaurant_id: Optional[str] = Query(default=None),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Order)
    if status:
        q = q.filter(Order.status == status.upper().strip())
    if restaurant_id:
        q = q.filter(Order.restaurant_id == restaurant_id.strip())
    orders = q.order_by(Order.created_at.desc()).all()
    return {"orders": [serialize_order(db, o, include_audit=True) for o in orders], "count": len(orders)}


@router.post("/orders/{order_id}/status")
def admin_update_order_status(
    order_id: str,
    payload: OrderStatusUpdateRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    result = update_order_status_by_actor(db, current_user, order_id, payload.status, payload.note or "")
    return {"order": serialize_order(db, result["order"], include_audit=True), "rewards": result["reward_result"]}


@router.get("/audit-logs")
def admin_get_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    logs = db.query(OrderAuditLog).order_by(OrderAuditLog.created_at.desc()).limit(limit).all()
    return {
        "logs": [
            {
                "id": l.id,
                "order_id": l.order_id,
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
        ],
        "count": len(logs),
    }


@router.get("/disputes")
def admin_list_disputes(
    status: Optional[str] = Query(default=None),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(DeliveryDispute)
    if status:
        q = q.filter(DeliveryDispute.status == status.upper().strip())
    disputes = q.order_by(DeliveryDispute.created_at.desc()).all()
    items = []
    for d in disputes:
        data = serialize_dispute(d)
        order = db.query(Order).filter(Order.id == d.order_id).first()
        cust = db.query(User).filter(User.id == d.user_id).first()
        data["restaurant_name"] = order.restaurant_name if order else d.restaurant_id
        data["order_status"] = order.status if order else None
        data["order_total"] = order.total_amount if order else None
        data["customer_email"] = cust.email if cust else None
        items.append(data)
    return {"disputes": items, "count": len(items)}


@router.post("/disputes/{dispute_id}/resolve")
def admin_resolve_dispute(
    dispute_id: int,
    payload: DisputeResolveRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    result = resolve_delivery_dispute(
        db,
        current_user,
        dispute_id,
        resolution=payload.resolution,
        admin_note=payload.admin_note,
    )
    return {
        "dispute": serialize_dispute(result["dispute"]),
        "order": serialize_order(db, result["order"], include_audit=True, viewer=current_user),
        "rewards": result["rewards"],
    }


@router.post("/import-dataset")
def trigger_dataset_import(
    update_existing: bool = Query(default=False),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return import_dataset_directory(db, update_existing=update_existing)


@router.get("/import-logs")
def get_import_logs(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    logs = db.query(DatasetImportLog).order_by(DatasetImportLog.imported_at.desc()).limit(50).all()
    return {
        "logs": [
            {
                "id": l.id,
                "file_name": l.file_name,
                "file_hash": l.file_hash[:12],
                "imported_restaurants": l.imported_restaurants,
                "imported_dishes": l.imported_dishes,
                "skipped_duplicates": l.skipped_duplicates,
                "failed_records": l.failed_records,
                "schema_mismatches": l.schema_mismatches,
                "errors": l.errors,
                "imported_at": l.imported_at.isoformat(),
            }
            for l in logs
        ]
    }
