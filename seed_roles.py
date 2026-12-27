"""Idempotent script to ensure role-based starter accounts exist using valid deliverable-format email domains."""

from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.security import hash_password  # noqa: E402
from app.database.session import SessionLocal, init_db  # noqa: E402
from app.models.models import Cart, Restaurant, User  # noqa: E402


def seed_role_accounts() -> None:
    init_db()
    with SessionLocal() as db:
        first_rest = db.query(Restaurant).order_by(Restaurant.id.asc()).first()
        assigned_id = first_rest.id if first_rest else None

        # Migrate our own previously seeded .local accounts if present so EmailStr accepts login
        old_admin = db.query(User).filter(User.email == "admin@twiggygenie.local").first()
        if old_admin and not db.query(User).filter(User.email == "admin@twiggygenie.com").first():
            old_admin.email = "admin@twiggygenie.com"
            print("Updated seeded admin email to admin@twiggygenie.com")

        old_staff = db.query(User).filter(User.email == "staff.r001@twiggygenie.local").first()
        if old_staff and not db.query(User).filter(User.email == "staff.r001@twiggygenie.com").first():
            old_staff.email = "staff.r001@twiggygenie.com"
            print("Updated seeded staff email to staff.r001@twiggygenie.com")

        db.commit()

        # Create Admin account if absent
        if not db.query(User).filter(User.email == "admin@twiggygenie.com").first():
            admin = User(
                full_name="Platform Admin",
                email="admin@twiggygenie.com",
                password_hash=hash_password("Admin@1234"),
                city="Bengaluru",
                role="admin",
                is_admin=True,
                dietary_preference="veg",
            )
            db.add(admin)
            db.flush()
            db.add(Cart(user_id=admin.id))
            print("Created admin account: admin@twiggygenie.com / Admin@1234")

        # Create Restaurant Staff account assigned to R001 if absent
        if assigned_id and not db.query(User).filter(User.email == "staff.r001@twiggygenie.com").first():
            staff = User(
                full_name=f"{first_rest.name} Staff",
                email="staff.r001@twiggygenie.com",
                password_hash=hash_password("Staff@1234"),
                city=first_rest.city or "Bengaluru",
                role="restaurant_staff",
                assigned_restaurant_id=assigned_id,
                is_admin=False,
                dietary_preference="veg",
            )
            db.add(staff)
            db.flush()
            db.add(Cart(user_id=staff.id))
            print(f"Created staff account: staff.r001@twiggygenie.com / Staff@1234 (restaurant={assigned_id})")

        db.commit()


if __name__ == "__main__":
    seed_role_accounts()
