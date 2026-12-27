"""Ratings and reviews API with duplicate-review prevention (edit supported)."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.core.security_guard import sanitize_untrusted_text
from app.database.session import get_db
from app.models.models import Dish, Order, Restaurant, Review, User
from app.schemas.schemas import ReviewCreateRequest

router = APIRouter(prefix="/api/reviews", tags=["Reviews"])


def _recompute_ratings(db: Session, restaurant_id: str, dish_id: str = None) -> None:
    rest_reviews = db.query(Review).filter(Review.restaurant_id == restaurant_id).all()
    rest = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if rest and rest_reviews:
        rest.rating = round(sum(r.overall_rating for r in rest_reviews) / len(rest_reviews), 2)
        rest.review_count = len(rest_reviews)
    if dish_id:
        dish_reviews = db.query(Review).filter(Review.dish_id == dish_id).all()
        dish = db.query(Dish).filter(Dish.id == dish_id).first()
        if dish and dish_reviews:
            dish.rating = round(sum(r.overall_rating for r in dish_reviews) / len(dish_reviews), 2)
            dish.review_count = len(dish_reviews)


def _serialize_review(db: Session, r: Review) -> dict:
    user = db.query(User).filter(User.id == r.user_id).first()
    rest = db.query(Restaurant).filter(Restaurant.id == r.restaurant_id).first()
    return {
        "id": r.id,
        "user_id": r.user_id,
        "reviewer_name": user.full_name if user else "Customer",
        "order_id": r.order_id,
        "restaurant_id": r.restaurant_id,
        "restaurant_name": rest.name if rest else r.restaurant_id,
        "dish_id": r.dish_id,
        "taste_rating": r.taste_rating,
        "quantity_rating": r.quantity_rating,
        "packaging_rating": r.packaging_rating,
        "customization_accuracy_rating": r.customization_accuracy_rating,
        "overall_rating": r.overall_rating,
        "feedback_text": sanitize_untrusted_text(r.feedback_text),
        "created_at": r.created_at.isoformat(),
        "updated_at": r.updated_at.isoformat(),
    }


@router.post("")
def create_review(
    payload: ReviewCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == payload.order_id, Order.user_id == current_user.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.status != "DELIVERED":
        raise HTTPException(status_code=400, detail="Only delivered orders can be reviewed.")

    existing = db.query(Review).filter(Review.order_id == order.id).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="A review already exists for this order. Use PUT /api/reviews/order/{order_id} to edit it.",
        )

    overall = round((payload.taste_rating + payload.quantity_rating + payload.packaging_rating + payload.customization_accuracy_rating) / 4.0, 2)
    dish_id = payload.dish_id or ((order.items_snapshot or [{}])[0].get("dish_id") if order.items_snapshot else None)

    review = Review(
        user_id=current_user.id,
        order_id=order.id,
        restaurant_id=order.restaurant_id,
        dish_id=dish_id,
        taste_rating=payload.taste_rating,
        quantity_rating=payload.quantity_rating,
        packaging_rating=payload.packaging_rating,
        customization_accuracy_rating=payload.customization_accuracy_rating,
        overall_rating=overall,
        feedback_text=sanitize_untrusted_text(payload.feedback_text or "", max_len=1000),
    )
    db.add(review)
    db.flush()
    _recompute_ratings(db, order.restaurant_id, dish_id)
    db.commit()
    db.refresh(review)
    return _serialize_review(db, review)


@router.put("/order/{order_id}")
def update_review(
    order_id: str,
    payload: ReviewCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = db.query(Review).filter(Review.order_id == order_id, Review.user_id == current_user.id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found for this order.")

    review.taste_rating = payload.taste_rating
    review.quantity_rating = payload.quantity_rating
    review.packaging_rating = payload.packaging_rating
    review.customization_accuracy_rating = payload.customization_accuracy_rating
    review.overall_rating = round((payload.taste_rating + payload.quantity_rating + payload.packaging_rating + payload.customization_accuracy_rating) / 4.0, 2)
    review.feedback_text = sanitize_untrusted_text(payload.feedback_text or "", max_len=1000)
    db.flush()
    _recompute_ratings(db, review.restaurant_id, review.dish_id)
    db.commit()
    db.refresh(review)
    return _serialize_review(db, review)


@router.get("")
def list_all_reviews(db: Session = Depends(get_db)):
    reviews = db.query(Review).order_by(Review.created_at.desc()).limit(100).all()
    return {"reviews": [_serialize_review(db, r) for r in reviews], "count": len(reviews)}


@router.get("/mine")
def list_my_reviews(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    reviews = db.query(Review).filter(Review.user_id == current_user.id).order_by(Review.created_at.desc()).all()
    return {"reviews": [_serialize_review(db, r) for r in reviews], "count": len(reviews)}


@router.get("/restaurant/{restaurant_id}")
def restaurant_reviews(restaurant_id: str, db: Session = Depends(get_db)):
    reviews = db.query(Review).filter(Review.restaurant_id == restaurant_id).order_by(Review.created_at.desc()).all()
    avg = round(sum(r.overall_rating for r in reviews) / len(reviews), 2) if reviews else None
    return {"reviews": [_serialize_review(db, r) for r in reviews], "count": len(reviews), "average_rating": avg}


@router.get("/dish/{dish_id}")
def dish_reviews(dish_id: str, db: Session = Depends(get_db)):
    reviews = db.query(Review).filter(Review.dish_id == dish_id).order_by(Review.created_at.desc()).all()
    avg = round(sum(r.overall_rating for r in reviews) / len(reviews), 2) if reviews else None
    return {"reviews": [_serialize_review(db, r) for r in reviews], "count": len(reviews), "average_rating": avg}
