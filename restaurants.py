"""Restaurants, menus, strict dish search, personalized recommendations, and budget planner API."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_user, get_optional_user
from app.core.security_guard import detect_prompt_injection, sanitize_untrusted_text
from app.database.session import get_db
from app.models.models import Dish, Restaurant, User
from app.schemas.schemas import BudgetPlanRequest
from app.services.food_intelligence import (
    evaluate_dish_for_user,
    get_personalized_recommendations,
    plan_budget_meals,
    search_dishes_grouped_by_restaurant,
)
from app.services.location_service import (
    check_restaurant_discovery_visibility,
    get_restaurant_coords,
    load_known_profile_cities,
    resolve_customer_location,
    serialize_location_context,
)
from app.services.query_parser import dish_matches_terms, parse_food_query

router = APIRouter(prefix="/api", tags=["Restaurants & Menu"])


def _build_customer_location(
    current_user: Optional[User],
    delivery_address: Optional[str] = None,
    city: Optional[str] = None,
    customer_lat: Optional[float] = None,
    customer_lng: Optional[float] = None,
) -> Optional[dict]:
    has_override = bool(
        (delivery_address and delivery_address.strip())
        or (city and city.strip())
        or (customer_lat is not None and customer_lng is not None)
    )
    if has_override:
        return resolve_customer_location(
            delivery_address=delivery_address if delivery_address is not None else (current_user.delivery_address if current_user else ""),
            city=city if city is not None else (current_user.city if current_user else ""),
            latitude=customer_lat,
            longitude=customer_lng,
        )
    if current_user is not None:
        return resolve_customer_location(
            delivery_address=current_user.delivery_address,
            city=current_user.city,
            latitude=current_user.latitude,
            longitude=current_user.longitude,
        )
    return None


def _serialize_restaurant(
    db: Session,
    r: Restaurant,
    customer_location: Optional[dict] = None,
) -> dict:
    check = detect_prompt_injection(r.description)
    r_lat, r_lng = get_restaurant_coords(r)
    elig = check_restaurant_discovery_visibility(r, customer_location) if customer_location is not None else None
    return {
        "id": r.id,
        "name": r.name,
        "description": check["sanitized_text"],
        "city": r.city,
        "address": r.address,
        "latitude": r_lat,
        "longitude": r_lng,
        "delivery_radius_km": r.delivery_radius_km,
        "serviceable_areas": r.serviceable_areas or [],
        "distance_km": elig["distance_km"] if elig else None,
        "distance_source": elig["distance_source"] if elig else None,
        "can_deliver": elig["can_deliver"] if elig else None,
        "delivery_status": elig["delivery_status"] if elig else None,
        "delivery_reason": elig["message"] if elig else None,
        "discovery_match_type": elig.get("discovery_match_type") if elig else None,
        "cuisines": r.cuisines or [],
        "rating": r.rating,
        "review_count": r.review_count,
        "is_open": r.is_open,
        "is_veg_only": r.is_veg_only,
        "is_jain_friendly": r.is_jain_friendly,
        "avg_prep_time_min": r.avg_prep_time_min,
        "avg_delivery_time_min": r.avg_delivery_time_min,
        "delivery_fee": r.delivery_fee,
        "min_order_amount": r.min_order_amount,
        "price_for_two": r.price_for_two,
        "image_url": r.image_url,
        "dish_count": db.query(Dish).filter(Dish.restaurant_id == r.id, Dish.is_hidden_duplicate == False).count(),  # noqa: E712
        "injection_flagged": check["is_suspicious"],
    }


@router.get("/location/cities")
def get_profile_cities():
    """Return all unique customer profile cities read dynamically from intents.json."""
    cities = load_known_profile_cities()
    return {"cities": cities, "count": len(cities)}


@router.get("/dataset-status")
def get_dataset_status(db: Session = Depends(get_db)):
    rest_count = db.query(Restaurant).count()
    dish_count = db.query(Dish).filter(Dish.is_hidden_duplicate == False).count()  # noqa: E712
    return {
        "loaded": rest_count > 0 or dish_count > 0,
        "restaurant_count": rest_count,
        "dish_count": dish_count,
        "message": (
            f"Loaded {rest_count} restaurant(s) and {dish_count} dish(es) from dataset."
            if rest_count > 0 or dish_count > 0
            else "No dataset files imported yet. Place your JSON/CSV files in dataset/ and run python backend/import_dataset.py."
        ),
    }


@router.get("/search")
def dish_first_search(
    query: Optional[str] = Query(default=None),
    cuisine: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    delivery_address: Optional[str] = Query(default=None),
    customer_lat: Optional[float] = Query(default=None, ge=-90, le=90),
    customer_lng: Optional[float] = Query(default=None, ge=-180, le=180),
    deliverable_only: Optional[bool] = Query(default=None),
    dietary: Optional[str] = Query(default=None),
    max_price: Optional[float] = Query(default=None),
    spice_level: Optional[str] = Query(default=None),
    min_rating: Optional[float] = Query(default=None),
    veg_only: Optional[bool] = Query(default=None),
    jain_friendly: Optional[bool] = Query(default=None),
    open_only: bool = Query(default=True),
    safe_only: bool = Query(default=True),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Dish-first, restaurant-second search enforcing verified delivery coverage when location is present."""
    cust_loc = _build_customer_location(current_user, delivery_address, city, customer_lat, customer_lng)
    eff_deliverable = (
        bool(deliverable_only)
        if deliverable_only is not None
        else bool(cust_loc and cust_loc.get("has_location"))
    )
    # When filtering by verified delivery coverage, do NOT apply redundant city-name-only substring filtering
    # so nearby towns that genuinely deliver to the customer's address CAN appear!
    result = search_dishes_grouped_by_restaurant(
        db=db,
        user=current_user,
        query=query,
        cuisine=cuisine,
        city=None if eff_deliverable else city,
        dietary=dietary,
        max_price=max_price,
        spice_level=spice_level,
        min_rating=min_rating,
        veg_only=veg_only,
        jain_friendly=jain_friendly,
        open_only=open_only,
        available_only=True,
        enforce_user_safety=safe_only,
        customer_location=cust_loc,
        deliverable_only=eff_deliverable,
    )
    return result


@router.get("/restaurants")
def list_restaurants(
    query: Optional[str] = Query(default=None),
    cuisine: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    delivery_address: Optional[str] = Query(default=None),
    customer_lat: Optional[float] = Query(default=None, ge=-90, le=90),
    customer_lng: Optional[float] = Query(default=None, ge=-180, le=180),
    deliverable_only: Optional[bool] = Query(default=None),
    veg_only: Optional[bool] = Query(default=None),
    jain_friendly: Optional[bool] = Query(default=None),
    min_rating: Optional[float] = Query(default=None),
    max_price: Optional[float] = Query(default=None),
    max_prep_time: Optional[int] = Query(default=None),
    max_delivery_time: Optional[int] = Query(default=None),
    open_only: Optional[bool] = Query(default=None),
    dietary: Optional[str] = Query(default=None),
    spice_level: Optional[str] = Query(default=None),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    cust_loc = _build_customer_location(current_user, delivery_address, city, customer_lat, customer_lng)
    eff_deliverable = (
        bool(deliverable_only)
        if deliverable_only is not None
        else bool(cust_loc and cust_loc.get("has_location"))
    )

    # Dish-first path whenever searching by dish/query or price cap
    if query or max_price is not None or dietary or spice_level:
        grouped = search_dishes_grouped_by_restaurant(
            db=db,
            user=current_user,
            query=query,
            cuisine=cuisine,
            city=None if eff_deliverable else city,
            dietary=dietary,
            max_price=max_price,
            spice_level=spice_level,
            min_rating=min_rating,
            veg_only=veg_only,
            jain_friendly=jain_friendly,
            open_only=bool(open_only) if open_only is not None else False,
            available_only=True,
            enforce_user_safety=bool(current_user),
            customer_location=cust_loc,
            deliverable_only=eff_deliverable,
        )
        rests = grouped["restaurants"]
        if max_prep_time is not None:
            rests = [r for r in rests if r["avg_prep_time_min"] is not None and r["avg_prep_time_min"] <= max_prep_time]
        if max_delivery_time is not None:
            rests = [r for r in rests if r["avg_delivery_time_min"] is not None and r["avg_delivery_time_min"] <= max_delivery_time]

        # Also include exact restaurant-name matches when no dish matched and no price cap was set
        if query and max_price is None and not dietary and not spice_level and not rests:
            ql = query.lower().strip()
            for r in db.query(Restaurant).filter(Restaurant.is_active == True).all():  # noqa: E712
                if open_only is True and not r.is_open:
                    continue
                if eff_deliverable and cust_loc is not None:
                    if not check_restaurant_discovery_visibility(r, cust_loc)["show_in_discovery"]:
                        continue
                elif city and city.lower() not in (r.city or "").lower():
                    continue
                if ql in r.name.lower() or any(ql in c.lower() for c in (r.cuisines or [])):
                    rests.append({**_serialize_restaurant(db, r, cust_loc), "matching_dishes": [], "matching_dish_count": 0})

        return {
            "restaurants": rests,
            "count": len(rests),
            "dish_count": sum(r.get("matching_dish_count", 0) for r in rests),
            "delivery_filter": grouped.get("delivery_filter"),
        }

    rows = db.query(Restaurant).filter(Restaurant.is_active == True).all()  # noqa: E712
    results = []
    excluded_out_of_range = 0
    excluded_unverified = 0
    excluded_other_city = 0
    for r in rows:
        elig = check_restaurant_discovery_visibility(r, cust_loc) if cust_loc is not None else None
        if eff_deliverable and elig is not None and not elig["show_in_discovery"]:
            if elig["delivery_status"] == "unavailable":
                excluded_out_of_range += 1
            else:
                excluded_unverified += 1
                if elig.get("reason") == "different_city_unverified":
                    excluded_other_city += 1
            continue
        if not eff_deliverable and city and city.lower() not in (r.city or "").lower():
            continue
        if cuisine and not any(cuisine.lower() in c.lower() for c in (r.cuisines or [])):
            continue
        if veg_only is True and not r.is_veg_only:
            continue
        if jain_friendly is True and not r.is_jain_friendly:
            continue
        if min_rating is not None and (r.rating is None or r.rating < min_rating):
            continue
        if max_prep_time is not None and (r.avg_prep_time_min is None or r.avg_prep_time_min > max_prep_time):
            continue
        if max_delivery_time is not None and (r.avg_delivery_time_min is None or r.avg_delivery_time_min > max_delivery_time):
            continue
        if open_only is True and not r.is_open:
            continue
        results.append(_serialize_restaurant(db, r, cust_loc))

    results.sort(
        key=lambda x: (
            -(1 if x["is_open"] else 0),
            x["distance_km"] if x.get("distance_km") is not None else 999999.0,
            -(x["rating"] or 0),
            x["name"],
        )
    )
    loc_summary = None
    if cust_loc is not None:
        loc_ctx = serialize_location_context(cust_loc)
        msg = ""
        if eff_deliverable and not results:
            lbl = loc_ctx["label"] or "your selected address"
            msg = (
                f"No restaurants currently deliver to {lbl}. "
                "Restaurants outside verified delivery coverage are hidden. "
                "Try updating your delivery address or enabling GPS location."
                if loc_ctx["has_location"]
                else "Please set your delivery address or enable location access to see nearby restaurants."
            )
        verified_count = sum(1 for r in results if r.get("delivery_status") == "verified_available")
        unverified_city_count = sum(1 for r in results if r.get("delivery_status") == "unverified")
        loc_summary = {
            "location": loc_ctx,
            "deliverable_only": eff_deliverable,
            "verified_count": verified_count,
            "unverified_city_count": unverified_city_count,
            "excluded_out_of_range": excluded_out_of_range,
            "excluded_other_city": excluded_other_city,
            "excluded_unverified": excluded_unverified,
            "message": msg,
        }
    return {"restaurants": results, "count": len(results), "delivery_filter": loc_summary}


@router.get("/restaurants/{restaurant_id}")
def get_restaurant(
    restaurant_id: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail=f"Restaurant '{restaurant_id}' not found.")
    cust_loc = _build_customer_location(current_user)
    return _serialize_restaurant(db, r, cust_loc)


@router.get("/restaurants/{restaurant_id}/menu")
def get_restaurant_menu(
    restaurant_id: str,
    dietary: Optional[str] = Query(default=None),
    max_price: Optional[float] = Query(default=None),
    spice_level: Optional[str] = Query(default=None),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail=f"Restaurant '{restaurant_id}' not found.")
    dishes = db.query(Dish).filter(Dish.restaurant_id == restaurant_id, Dish.is_hidden_duplicate == False).all()  # noqa: E712
    items = []
    for d in dishes:
        if dietary and d.dietary_type != dietary.lower() and not (dietary.lower() == "jain" and d.is_jain_friendly):
            continue
        if max_price is not None and d.price > max_price:
            continue
        if spice_level and d.spice_level != spice_level.lower():
            continue
        items.append(evaluate_dish_for_user(d, r, current_user))
    items.sort(key=lambda x: (-x["match_score"], x["name"]))
    cust_loc = _build_customer_location(current_user)
    return {"restaurant": _serialize_restaurant(db, r, cust_loc), "menu": items, "count": len(items)}


@router.get("/dishes")
def search_dishes(
    query: Optional[str] = Query(default=None),
    cuisine: Optional[str] = Query(default=None),
    dietary: Optional[str] = Query(default=None),
    max_price: Optional[float] = Query(default=None),
    spice_level: Optional[str] = Query(default=None),
    safe_only: bool = Query(default=False),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    parsed = parse_food_query(query) if query else None
    terms = parsed["dish_terms"] if parsed else []
    eff_max_price = max_price if max_price is not None else (parsed["budget"] if parsed else None)
    eff_dietary = dietary or (parsed["dietary"] if parsed else None)
    eff_spice = spice_level or (parsed["spice_level"] if parsed else None)
    eff_cuisine = cuisine or (parsed["cuisine"] if parsed else None)

    rows = (
        db.query(Dish, Restaurant)
        .join(Restaurant, Dish.restaurant_id == Restaurant.id)
        .filter(Restaurant.is_active == True, Dish.is_hidden_duplicate == False)  # noqa: E712
        .all()
    )
    items = []
    for d, r in rows:
        relevance = 0
        if terms:
            is_match, relevance = dish_matches_terms(d.name, d.category, d.cuisine, d.description, terms)
            if not is_match:
                continue
        if eff_cuisine and eff_cuisine.lower() not in (d.cuisine or "").lower() and not any(
            eff_cuisine.lower() in c.lower() for c in (r.cuisines or [])
        ):
            continue
        if eff_dietary:
            ed = eff_dietary.lower()
            if ed == "veg" and d.dietary_type not in ("veg", "jain"):
                continue
            elif ed == "jain" and d.dietary_type != "jain" and not d.is_jain_friendly:
                continue
            elif ed not in ("veg", "jain") and d.dietary_type != ed:
                continue
        if eff_max_price is not None and d.price > float(eff_max_price):
            continue
        if eff_spice and d.spice_level != eff_spice.lower():
            continue

        ev = evaluate_dish_for_user(d, r, current_user, budget=float(eff_max_price) if eff_max_price is not None else None)
        if safe_only and current_user and (not ev["dietary_compatible"] or ev["allergen_status"] == "unsafe"):
            continue
        ev["relevance_score"] = relevance
        items.append(ev)

    items.sort(key=lambda x: (-x.get("relevance_score", 0), -x["match_score"], x["price"]))
    return {"dishes": items, "count": len(items)}


@router.get("/dishes/{dish_id}")
def get_dish(
    dish_id: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    dish = db.query(Dish).filter(Dish.id == dish_id).first()
    if not dish:
        raise HTTPException(status_code=404, detail=f"Dish '{dish_id}' not found.")
    rest = db.query(Restaurant).filter(Restaurant.id == dish.restaurant_id).first()
    return evaluate_dish_for_user(dish, rest, current_user)


@router.get("/recommendations")
def recommendations(
    budget: Optional[float] = Query(default=None, gt=0),
    cuisine: Optional[str] = Query(default=None),
    max_spice: Optional[str] = Query(default=None),
    limit: int = Query(default=12, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = get_personalized_recommendations(
        db, current_user, budget=budget, cuisine=cuisine, max_spice=max_spice, limit=limit
    )
    return {"recommendations": items, "count": len(items)}


@router.post("/budget-planner")
def budget_planner(
    payload: BudgetPlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return plan_budget_meals(
        db,
        current_user,
        budget=payload.budget,
        allow_over_budget=payload.allow_over_budget,
        city=payload.city,
        cuisine=payload.cuisine,
        coupon_code=payload.coupon_code,
    )
