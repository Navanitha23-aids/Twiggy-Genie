# Twiggy Genie — Database Schema

Supports **SQLite** (local development default) and **PostgreSQL** (`DATABASE_URL=postgresql+psycopg2://...`) via SQLAlchemy 2.x ORM models in `backend/app/models/models.py`.

## Tables

| Table | Primary Key | Key Columns & Rules |
|---|---|---|
| `users` | `id` (int) | `email` (unique), `password_hash` (bcrypt), `dietary_preference`, `allergens` (JSON), `preferred_cuisines`, `spice_preference`, `default_budget`, `health_consent`, `health_sensitivities`, `loyalty_points`, `completed_orders_count` |
| `restaurants` | `id` (string) | **Preserves exact dataset ID.** `name`, `description`, `city`, `cuisines`, `rating` (nullable), `is_open`, `is_veg_only`, `is_jain_friendly`, `avg_prep_time_min`, `avg_delivery_time_min`, `delivery_fee`, `source_file`, `raw_metadata` |
| `dishes` | `id` (string) | **Preserves exact dataset ID.** FK `restaurant_id`, `price`, `dietary_type`, `is_jain_friendly`, `allergens` (JSON, **nullable = unknown!**), `allergens_declared`, `spice_level`, `customization_options`, `is_available`, `rating`, `raw_metadata` |
| `carts` | `id` (int) | Unique FK `user_id` |
| `cart_items` | `id` (int) | FK `cart_id`, `restaurant_id`, `dish_id`, `quantity`, `unit_price`, `customization`, `customization_cost`, `line_total` |
| `order_confirmations` | `confirmation_id` (string) | FK `user_id`, `cart_snapshot_hash` (SHA-256), `cart_snapshot`, `pricing_breakdown`, `expires_at`, `used`, `invalidated`, `invalidation_reason` |
| `orders` | `id` (string) | FK `user_id`, `restaurant_id`, `status` (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` or `CANCELLED`), unique `confirmation_id`, unique `idempotency_key`, `items_snapshot`, `status_history`, `eaten_marked`, `wellness_reminders` |
| `reviews` | `id` (int) | Unique FK `order_id`, FK `user_id`, `restaurant_id`, `dish_id`, 4 rating axes + `overall_rating`, `feedback_text` |
| `coupons` | `id` (int) | Unique `code`, `discount_type`, `discount_value`, `min_order_amount`, `is_first_order_only`, `min_completed_orders`, nullable `user_id` (for milestone coupons) |
| `reward_transactions` | `id` (int) | FK `user_id`, `order_id`, `points_delta`, `reason`, `transaction_type` |
| `chat_sessions` | `id` (string) | FK `user_id`, `title`, `constraints` (persisted multi-turn state) |
| `chat_messages` | `id` (int) | FK `session_id`, `role`, `content`, `tool_calls`, `tool_results`, `food_cards`, `confirmation_data` |
| `dataset_import_logs` | `id` (int) | `file_name`, `file_hash` (SHA-256 duplicate guard), counts, `schema_mismatches`, `errors` |

## Migrating to PostgreSQL

1. Create a PostgreSQL database `twiggy_genie`.
2. Set `DATABASE_URL=postgresql+psycopg2://user:password@host:5432/twiggy_genie` in `.env`.
3. Start the backend (or run `python backend/import_dataset.py`) — `Base.metadata.create_all()` creates all tables automatically.
