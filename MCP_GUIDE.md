# Twiggy Genie — MCP Server Integration Guide

The MCP server (`mcp-server/server.py`) uses the **official Python MCP SDK (`FastMCP`)** with **Streamable HTTP transport** mounted at `/mcp` and **Bearer JWT authentication**.

## Endpoints
- **MCP Endpoint:** `http://localhost:8001/mcp`
- **Health Check:** `http://localhost:8001/health`

## Authentication
Every request to `/mcp` must include:
```
Authorization: Bearer <JWT_ACCESS_TOKEN>
```
Obtain a JWT by logging in or registering via `POST http://localhost:8000/api/auth/login`.
Requests missing or presenting an invalid/expired token receive `401 Unauthorized`.

## The 8 Exposed MCP Tools

| Tool | Required Args | Description |
|---|---|---|
| `search_restaurants` | *(all optional)* | Search real restaurants by query, cuisine, city, price, veg/jain, rating, open status. |
| `get_menu` | `restaurant_id` | Retrieve menu with dietary, allergen (`unknown != safe`), spice, and explanation metadata. |
| `add_to_cart` | `dish_id` | Add item with validated customization options and backend safety checks. |
| `view_cart` | *(optional `coupon_code`)* | View cart items and transparent pricing breakdown. |
| `preview_order` | *(optional `coupon_code`, `delivery_address`)* | Generate single-use, cart-snapshot-bound, time-limited `confirmation_id`. |
| `place_order` | `confirmation_id` | Place order **only** after explicit user confirmation. |
| `track_order` | *(optional `order_id`)* | Track specific order or list authenticated user's orders. |
| `cancel_order` | `order_id` | Cancel active order owned by the authenticated user. |

## Running the MCP Server
```bash
cd mcp-server
pip install -r requirements.txt
python server.py
```

## Connecting with MCP Inspector
```bash
npx @modelcontextprotocol/inspector
```
1. Select Transport: **Streamable HTTP**
2. URL: `http://localhost:8001/mcp`
3. Add Header: `Authorization: Bearer <your-jwt-token>`
4. Click **Connect** and list/invoke all 8 tools.
