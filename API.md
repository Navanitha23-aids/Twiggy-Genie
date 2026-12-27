# Twiggy Genie — REST & SSE API Reference

Interactive OpenAPI documentation is available at `http://localhost:8000/docs`.

## Auth (`/api/auth`)
- `POST /api/auth/register` — Register user with full preferences & optional consented health sensitivities.
- `POST /api/auth/login` — Authenticate and receive JWT Bearer token.
- `POST /api/auth/logout` — Authenticated logout acknowledgment.
- `GET /api/auth/me` — Current authenticated user profile.

## Users & Dashboard (`/api/users`)
- `GET /api/users/profile` / `PUT /api/users/profile` / `PUT /api/users/preferences`
- `GET /api/users/dashboard` — Aggregated welcome, recommendations, restaurants, cart, active orders, loyalty, discounts, budget summary.

## Restaurants, Menus & Intelligence (`/api`)
- `GET /api/dataset-status`
- `GET /api/restaurants` — Filters: `query`, `cuisine`, `city`, `veg_only`, `jain_friendly`, `min_rating`, `max_price`, `max_prep_time`, `max_delivery_time`, `open_only`.
- `GET /api/restaurants/{id}`
- `GET /api/restaurants/{id}/menu`
- `GET /api/dishes` — Cross-restaurant dish search with `safe_only`.
- `GET /api/dishes/{dish_id}`
- `GET /api/recommendations` — Personalized, explained, allergen-safe recommendations.
- `POST /api/budget-planner` — Complete meal combinations strictly within stated budget.

## Cart (`/api/cart`)
- `GET /api/cart`
- `POST /api/cart/items` — Validates allergen/dietary safety, open restaurant, and customization options.
- `PUT /api/cart/items/{item_id}` — Updates quantity/customization and invalidates pending confirmations.
- `DELETE /api/cart/items/{item_id}`
- `DELETE /api/cart/clear`

## Orders (`/api/orders`)
- `POST /api/orders/preview` — Issues single-use, cart-hash-bound, TTL-limited `confirmation_id`.
- `POST /api/orders/place` — Validates `confirmation_id` and places order.
- `GET /api/orders` — User's isolated order history.
- `GET /api/orders/{id}` / `GET /api/orders/{id}/track`
- `POST /api/orders/{id}/advance` — Status simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`); grants loyalty rewards on `DELIVERED`.
- `POST /api/orders/{id}/cancel`
- `POST /api/orders/{id}/mark-eaten` — Returns non-medical after-meal wellness reminders.

## Rewards & Reviews
- `GET /api/rewards` / `GET /api/rewards/coupons` / `GET /api/rewards/apply-preview`
- `POST /api/reviews` / `PUT /api/reviews/order/{order_id}` / `GET /api/reviews` / `GET /api/reviews/mine` / `GET /api/reviews/restaurant/{id}` / `GET /api/reviews/dish/{id}`

## AI Genie Chat (`/api/chat`)
- `GET /api/chat/sessions` / `GET /api/chat/sessions/{id}`
- `POST /api/chat/message` — Multi-turn chat response with tool calls, food cards, cart & confirmation data.
- `POST /api/chat/stream` — Server-Sent Events (`status`, `tool_call`, `tool_result`, `token`, `food_cards`, `confirmation`, `cart`, `done`).

## Dataset Admin (`/api/admin`)
- `POST /api/admin/import-dataset`
- `GET /api/admin/import-logs`

## Health
- `GET /health`
