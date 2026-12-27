"""Per-user Cart API endpoints."""

from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import User
from app.schemas.schemas import AddToCartRequest, UpdateCartItemRequest
from app.services.commerce import (
    add_item_to_cart,
    clear_cart,
    remove_cart_item,
    serialize_cart,
    update_cart_item,
)

router = APIRouter(prefix="/api/cart", tags=["Cart"])


@router.get("")
def get_cart(
    coupon_code: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return serialize_cart(db, current_user, coupon_code=coupon_code)


@router.post("/items")
def add_to_cart(
    payload: AddToCartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return add_item_to_cart(
        db,
        current_user,
        dish_id=payload.dish_id,
        quantity=payload.quantity,
        customization=payload.customization.model_dump() if payload.customization else None,
        notes=payload.notes or "",
        replace_cart_if_different_restaurant=payload.replace_cart_if_different_restaurant,
    )


@router.put("/items/{item_id}")
def edit_cart_item(
    item_id: int,
    payload: UpdateCartItemRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_cart_item(
        db,
        current_user,
        item_id=item_id,
        quantity=payload.quantity,
        customization=payload.customization.model_dump() if payload.customization else None,
        notes=payload.notes,
    )


@router.delete("/items/{item_id}")
def delete_cart_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return remove_cart_item(db, current_user, item_id)


@router.delete("/clear")
def empty_cart(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return clear_cart(db, current_user)
