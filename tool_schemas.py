"""Typed Pydantic input and output schemas for all 8 Twiggy Genie MCP tools."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SearchRestaurantsOutput(BaseModel):
    ok: bool
    restaurants: List[Dict[str, Any]] = Field(default_factory=list)
    count: int = 0
    error: Optional[str] = None


class GetMenuOutput(BaseModel):
    ok: bool
    restaurant: Optional[Dict[str, Any]] = None
    menu: List[Dict[str, Any]] = Field(default_factory=list)
    count: int = 0
    error: Optional[str] = None


class CustomizationInput(BaseModel):
    spice_level: Optional[str] = Field(default=None, description="Requested spice level if supported by the dish")
    oil_level: Optional[str] = Field(default=None, description="Requested oil preference if supported")
    salt_level: Optional[str] = Field(default=None, description="Requested salt preference if supported")
    portion: Optional[str] = Field(default=None, description="Portion size if supported")
    toppings: List[str] = Field(default_factory=list, description="Supported toppings")
    add_ons: List[str] = Field(default_factory=list, description="Supported add-ons")


class CartToolOutput(BaseModel):
    ok: bool
    cart: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


class PreviewOrderOutput(BaseModel):
    ok: bool
    confirmation_id: Optional[str] = None
    expires_at: Optional[str] = None
    ttl_seconds: Optional[int] = None
    restaurant_name: Optional[str] = None
    items: List[Dict[str, Any]] = Field(default_factory=list)
    pricing: Optional[Dict[str, Any]] = None
    warnings: List[str] = Field(default_factory=list)
    requires_explicit_confirmation: bool = True
    error: Optional[str] = None


class PlaceOrderOutput(BaseModel):
    ok: bool
    order: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


class TrackOrderOutput(BaseModel):
    ok: bool
    order: Optional[Dict[str, Any]] = None
    orders: List[Dict[str, Any]] = Field(default_factory=list)
    error: Optional[str] = None


class CancelOrderOutput(BaseModel):
    ok: bool
    order: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
