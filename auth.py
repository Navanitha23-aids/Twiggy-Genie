"""Authentication endpoints: register, login, logout, current user."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    effective_role,
    get_current_user,
    hash_password,
    verify_password,
)
from app.database.session import get_db
from app.models.models import Cart, User
from app.schemas.schemas import AuthTokenResponse, UserLoginRequest, UserRegisterRequest, UserResponse

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    # Self-registration ALWAYS creates a standard customer account (no privilege escalation).
    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        city=payload.city.strip(),
        delivery_address=payload.delivery_address.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        dietary_preference=payload.dietary_preference,
        allergens=[a.lower() for a in payload.allergens],
        preferred_cuisines=payload.preferred_cuisines,
        spice_preference=payload.spice_preference,
        default_budget=payload.default_budget,
        health_consent=payload.health_consent,
        health_sensitivities=payload.health_sensitivities if payload.health_consent else [],
        role="customer",
        assigned_restaurant_id=None,
        is_admin=False,
    )
    db.add(user)
    db.flush()
    db.add(Cart(user_id=user.id))
    db.commit()
    db.refresh(user)

    token = create_access_token(
        user.id,
        user.email,
        role=effective_role(user),
        assigned_restaurant_id=user.assigned_restaurant_id,
    )
    return AuthTokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=AuthTokenResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    actual_role = effective_role(user)
    role_labels = {
        "customer": "Customer",
        "restaurant_staff": "Restaurant Staff",
        "admin": "Manager/Admin",
    }

    # Enforce backend role check whenever a role portal is specified by the login screen
    if payload.expected_role and payload.expected_role != actual_role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Access denied: this account is registered as {role_labels.get(actual_role, actual_role)}, "
                f"not {role_labels.get(payload.expected_role, payload.expected_role)}. "
                "Please go back and sign in through the correct role."
            ),
        )

    # For Restaurant Staff logins, also verify assigned restaurant ownership
    if actual_role == "restaurant_staff" and payload.restaurant_id is not None:
        req_rid = payload.restaurant_id.strip().upper()
        assigned_rid = (user.assigned_restaurant_id or "").strip().upper()
        if not assigned_rid:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This staff account has not been assigned to any restaurant yet. Contact an admin.",
            )
        if not req_rid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please enter your assigned Restaurant ID.",
            )
        if req_rid != assigned_rid:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Unauthorized restaurant ID '{req_rid}'. This staff account is not authorized for that restaurant.",
            )

    token = create_access_token(
        user.id,
        user.email,
        role=actual_role,
        assigned_restaurant_id=user.assigned_restaurant_id,
    )
    return AuthTokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)):
    return {"ok": True, "message": "Logged out successfully."}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)
