"""Registration of the exact 8 Twiggy Genie MCP tools."""

from typing import Any, Dict, List, Optional
from schemas.tool_schemas import (
    CancelOrderOutput,
    CartToolOutput,
    CustomizationInput,
    GetMenuOutput,
    PlaceOrderOutput,
    PreviewOrderOutput,
    SearchRestaurantsOutput,
    TrackOrderOutput,
)
from services.backend_client import BackendClientError, backend_request


def register_tools(mcp) -> None:
    """Attach all 8 required tools to a FastMCP instance."""

    @mcp.tool(
        name="search_restaurants",
        description="Search real restaurants in Twiggy Genie by query, cuisine, city, price, dietary flags, rating, or open status.",
    )
    async def search_restaurants(
        query: Optional[str] = None,
        cuisine: Optional[str] = None,
        city: Optional[str] = None,
        veg_only: Optional[bool] = None,
        jain_friendly: Optional[bool] = None,
        max_price: Optional[float] = None,
        min_rating: Optional[float] = None,
        open_only: Optional[bool] = None,
    ) -> SearchRestaurantsOutput:
        try:
            data = await backend_request(
                "GET",
                "/api/restaurants",
                params={
                    "query": query,
                    "cuisine": cuisine,
                    "city": city,
                    "veg_only": veg_only,
                    "jain_friendly": jain_friendly,
                    "max_price": max_price,
                    "min_rating": min_rating,
                    "open_only": open_only,
                },
            )
            return SearchRestaurantsOutput(
                ok=True,
                restaurants=data.get("restaurants", []),
                count=data.get("count", 0),
            )
        except BackendClientError as exc:
            return SearchRestaurantsOutput(ok=False, error=str(exc))

    @mcp.tool(
        name="get_menu",
        description="Fetch a restaurant's menu with personalized dietary, allergen safety (unknown != safe), spice, and explanation metadata.",
    )
    async def get_menu(
        restaurant_id: str,
        dietary: Optional[str] = None,
        max_price: Optional[float] = None,
        spice_level: Optional[str] = None,
    ) -> GetMenuOutput:
        try:
            data = await backend_request(
                "GET",
                f"/api/restaurants/{restaurant_id}/menu",
                params={
                    "dietary": dietary,
                    "max_price": max_price,
                    "spice_level": spice_level,
                },
            )
            return GetMenuOutput(
                ok=True,
                restaurant=data.get("restaurant"),
                menu=data.get("menu", []),
                count=data.get("count", 0),
            )
        except BackendClientError as exc:
            return GetMenuOutput(ok=False, error=str(exc))

    @mcp.tool(
        name="add_to_cart",
        description="Add a dish to the authenticated user's cart. Enforces allergen safety, dietary guardrails, open restaurant checks, and valid customization pricing.",
    )
    async def add_to_cart(
        dish_id: str,
        quantity: int = 1,
        customization: Optional[CustomizationInput] = None,
        notes: str = "",
        replace_cart_if_different_restaurant: bool = False,
    ) -> CartToolOutput:
        try:
            body: Dict[str, Any] = {
                "dish_id": dish_id,
                "quantity": quantity,
                "notes": notes,
                "replace_cart_if_different_restaurant": replace_cart_if_different_restaurant,
            }
            if customization is not None:
                body["customization"] = customization.model_dump(exclude_none=True)
            data = await backend_request("POST", "/api/cart/items", json_body=body)
            return CartToolOutput(ok=True, cart=data)
        except BackendClientError as exc:
            return CartToolOutput(ok=False, error=str(exc))

    @mcp.tool(
        name="view_cart",
        description="View the authenticated user's cart items and transparent pricing breakdown (food, customizations, delivery, discount, tax, total).",
    )
    async def view_cart(coupon_code: Optional[str] = None) -> CartToolOutput:
        try:
            data = await backend_request("GET", "/api/cart", params={"coupon_code": coupon_code})
            return CartToolOutput(ok=True, cart=data)
        except BackendClientError as exc:
            return CartToolOutput(ok=False, error=str(exc))

    @mcp.tool(
        name="preview_order",
        description="Generate a user-specific, cart-snapshot-bound, time-limited, single-use confirmation_id required before place_order.",
    )
    async def preview_order(
        coupon_code: Optional[str] = None,
        delivery_address: Optional[str] = None,
    ) -> PreviewOrderOutput:
        try:
            data = await backend_request(
                "POST",
                "/api/orders/preview",
                json_body={"coupon_code": coupon_code, "delivery_address": delivery_address},
            )
            return PreviewOrderOutput(
                ok=True,
                confirmation_id=data.get("confirmation_id"),
                expires_at=data.get("expires_at"),
                ttl_seconds=data.get("ttl_seconds"),
                restaurant_name=data.get("restaurant_name"),
                items=data.get("items", []),
                pricing=data.get("pricing"),
                warnings=data.get("warnings", []),
                requires_explicit_confirmation=True,
            )
        except BackendClientError as exc:
            return PreviewOrderOutput(ok=False, error=str(exc))

    @mcp.tool(
        name="place_order",
        description="Place the order ONLY after explicit user confirmation using the confirmation_id issued by preview_order.",
    )
    async def place_order(
        confirmation_id: str,
        special_instructions: str = "",
        idempotency_key: Optional[str] = None,
    ) -> PlaceOrderOutput:
        try:
            data = await backend_request(
                "POST",
                "/api/orders/place",
                json_body={
                    "confirmation_id": confirmation_id,
                    "special_instructions": special_instructions,
                    "idempotency_key": idempotency_key,
                },
            )
            return PlaceOrderOutput(ok=True, order=data)
        except BackendClientError as exc:
            return PlaceOrderOutput(ok=False, error=str(exc))

    @mcp.tool(
        name="track_order",
        description="Track a specific order by order_id or list the authenticated user's orders and statuses.",
    )
    async def track_order(order_id: Optional[str] = None) -> TrackOrderOutput:
        try:
            if order_id:
                data = await backend_request("GET", f"/api/orders/{order_id}/track")
                return TrackOrderOutput(ok=True, order=data, orders=[data])
            data = await backend_request("GET", "/api/orders")
            orders = data.get("orders", [])
            return TrackOrderOutput(ok=True, order=orders[0] if orders else None, orders=orders)
        except BackendClientError as exc:
            return TrackOrderOutput(ok=False, error=str(exc))

    @mcp.tool(
        name="cancel_order",
        description="Cancel an active order owned by the authenticated user (allowed prior to OUT_FOR_DELIVERY).",
    )
    async def cancel_order(order_id: str, reason: str = "Cancelled via MCP") -> CancelOrderOutput:
        try:
            data = await backend_request(
                "POST",
                f"/api/orders/{order_id}/cancel",
                json_body={"reason": reason},
            )
            return CancelOrderOutput(ok=True, order=data)
        except BackendClientError as exc:
            return CancelOrderOutput(ok=False, error=str(exc))
