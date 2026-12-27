export type DietaryType = 'veg' | 'jain' | 'eggetarian' | 'non_veg';
export type SpiceLevel = 'mild' | 'medium' | 'high';
export type UserRole = 'customer' | 'restaurant_staff' | 'admin';

export interface User {
  id: number;
  full_name: string;
  email: string;
  city: string;
  delivery_address: string;
  latitude?: number | null;
  longitude?: number | null;
  dietary_preference: DietaryType | string;
  allergens: string[];
  preferred_cuisines: string[];
  spice_preference: SpiceLevel | string;
  default_budget: number | null;
  health_consent: boolean;
  health_sensitivities: string[];
  loyalty_points: number;
  completed_orders_count: number;
  role: UserRole;
  assigned_restaurant_id: string | null;
  is_admin: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Restaurant {
  id: string;
  name: string;
  description?: string;
  city?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  delivery_radius_km?: number | null;
  serviceable_areas?: string[];
  distance_km?: number | null;
  distance_source?: string | null;
  can_deliver?: boolean | null;
  delivery_status?: 'verified_available' | 'unavailable' | 'unverified' | null;
  delivery_reason?: string | null;
  discovery_match_type?: string | null;
  cuisines: string[];
  rating: number | null;
  review_count: number;
  is_open: boolean;
  is_veg_only: boolean;
  is_jain_friendly: boolean;
  avg_prep_time_min: number | null;
  avg_delivery_time_min: number | null;
  delivery_fee: number | null;
  min_order_amount: number | null;
  price_for_two: number | null;
  image_url: string | null;
  dish_count: number;
  injection_flagged?: boolean;
  matching_dishes?: Dish[];
  matching_dish_count?: number;
  min_matching_price?: number;
  max_matching_price?: number;
}

export interface CustomizationOptionItem {
  label?: string;
  name?: string;
  value?: string;
  price?: number;
  price_delta?: number;
}

export interface CustomizationOptions {
  spice_levels?: Array<string | CustomizationOptionItem>;
  oil_levels?: Array<string | CustomizationOptionItem>;
  salt_levels?: Array<string | CustomizationOptionItem>;
  portions?: Array<string | CustomizationOptionItem>;
  toppings?: Array<string | CustomizationOptionItem>;
  add_ons?: Array<string | CustomizationOptionItem>;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  restaurant_name?: string;
  restaurant_is_open?: boolean;
  name: string;
  description?: string;
  category?: string | null;
  cuisine?: string | null;
  price: number;
  dietary_type: string;
  is_jain_friendly: boolean;
  allergens: string[] | null;
  allergens_declared: boolean;
  ingredients?: string[] | null;
  spice_level: string;
  oil_level?: string | null;
  salt_level?: string | null;
  prep_time_min?: number | null;
  delivery_time_min?: number | null;
  calories?: number | null;
  is_available: boolean;
  customization_options: CustomizationOptions;
  rating: number | null;
  review_count: number;
  image_url?: string | null;
  injection_flagged?: boolean;
  dietary_compatible?: boolean;
  allergen_status?: 'safe' | 'unsafe' | 'unknown';
  matched_allergens?: string[];
  explanation?: string;
  warnings: string[];
  match_score?: number;
}

export interface CustomizationSelection {
  spice_level?: string;
  oil_level?: string;
  salt_level?: string;
  portion?: string;
  toppings?: string[];
  add_ons?: string[];
}

export interface CartItem {
  id: number;
  restaurant_id: string;
  restaurant_name: string;
  dish_id: string;
  dish_name: string;
  quantity: number;
  unit_price: number;
  customization: Record<string, unknown>;
  customization_cost: number;
  line_total: number;
  notes: string;
  allergens_declared: boolean;
  allergens: string[] | null;
  dietary_type: string;
  spice_level: string;
  image_url?: string | null;
}

export interface PricingBreakdown {
  subtotal: number;
  customization_total: number;
  delivery_fee: number;
  discount_amount: number;
  coupon_code: string | null;
  tax_amount: number;
  total_amount: number;
  free_delivery_applied: boolean;
  notes: string[];
}

export interface Cart {
  cart_id: number;
  user_id: number;
  restaurant_id: string | null;
  restaurant_name: string | null;
  restaurant_is_open: boolean | null;
  items: CartItem[];
  item_count: number;
  pricing: PricingBreakdown;
}

export interface OrderPreview {
  confirmation_id: string;
  expires_at: string;
  ttl_seconds: number;
  cart_snapshot_hash: string;
  restaurant_id: string;
  restaurant_name: string;
  delivery_address: string;
  items: CartItem[];
  pricing: PricingBreakdown;
  warnings: string[];
  requires_explicit_confirmation: boolean;
}

export interface WellnessReminder {
  category: string;
  title: string;
  message: string;
}

export interface OrderAuditLog {
  id: number;
  order_id?: string;
  actor_user_id: number | null;
  actor_role: string;
  actor_email: string;
  from_status: string | null;
  to_status: string;
  action: string;
  note: string;
  created_at: string;
}

export interface DeliveryDispute {
  id: number;
  order_id: string;
  user_id: number;
  restaurant_id: string | null;
  restaurant_name?: string;
  customer_email?: string;
  order_status?: string;
  order_total?: number;
  dispute_type: 'NOT_RECEIVED' | 'RECEIVED_WITH_ISSUE';
  customer_report: string;
  staff_delivery_claim: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED_DELIVERED' | 'RESOLVED_REFUNDED' | 'RESOLVED_CANCELLED';
  admin_resolution_note: string;
  resolved_by_user_id: number | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  user_id: number;
  restaurant_id: string | null;
  restaurant_name: string;
  status:
    | 'PLACED'
    | 'ACCEPTED'
    | 'REJECTED'
    | 'PREPARING'
    | 'OUT_FOR_DELIVERY'
    | 'AWAITING_CONFIRMATION'
    | 'DELIVERED'
    | 'DISPUTED'
    | 'CANCELLED';
  delivery_otp?: string | null;
  delivery_otp_verified?: boolean;
  delivery_otp_verified_at?: string | null;
  delivery_otp_attempts?: number;
  delivery_otp_locked?: boolean;
  staff_delivery_claimed_at?: string | null;
  staff_delivery_claim_note?: string | null;
  disputes?: DeliveryDispute[];
  items_snapshot: CartItem[];
  subtotal: number;
  customization_total: number;
  delivery_fee: number;
  discount_amount: number;
  coupon_code: string | null;
  tax_amount: number;
  total_amount: number;
  delivery_address: string;
  special_instructions: string;
  status_history: Array<{ status: string; timestamp: string; note: string; updated_by_role?: string }>;
  audit_logs?: OrderAuditLog[];
  eaten_marked: boolean;
  eaten_at: string | null;
  wellness_reminders: WellnessReminder[] | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  has_review: boolean;
  created_at: string;
  updated_at: string;
}

export interface Coupon {
  code: string;
  title: string;
  description: string;
  discount_type: string;
  discount_value: number;
  min_order_amount: number;
  max_discount: number | null;
  is_first_order_only: boolean;
  min_completed_orders: number;
  is_personal_reward: boolean;
  eligible: boolean;
  reason: string;
}

export interface RewardTransaction {
  id: number;
  order_id: string | null;
  points_delta: number;
  reason: string;
  transaction_type: string;
  created_at: string;
}

export interface RewardsSummary {
  loyalty_points: number;
  completed_orders_count: number;
  milestone_target: number;
  milestone_progress: number;
  orders_until_next_coupon: number;
  milestone_coupon_value: number;
  coupons: Coupon[];
  history: RewardTransaction[];
}

export interface Review {
  id: number;
  user_id: number;
  reviewer_name: string;
  order_id: string;
  restaurant_id: string;
  restaurant_name: string;
  dish_id: string | null;
  taste_rating: number;
  quantity_rating: number;
  packaging_rating: number;
  customization_accuracy_rating: number;
  overall_rating: number;
  feedback_text: string;
  created_at: string;
  updated_at: string;
}

export interface ChatToolEvent {
  name?: string;
  tool?: string;
  arguments?: Record<string, unknown>;
  result?: unknown;
  [key: string]: unknown;
}

export interface ChatMessage {
  id?: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tool_calls?: ChatToolEvent[];
  tool_results?: ChatToolEvent[];
  food_cards?: Dish[];
  restaurant_results?: Restaurant[];
  confirmation?: OrderPreview | null;
  created_at?: string;
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  constraints: Record<string, unknown>;
  updated_at: string;
  message_count: number;
}

export interface DatasetStatus {
  loaded: boolean;
  restaurant_count: number;
  dish_count: number;
  message: string;
}

export interface BudgetPlanCombo {
  restaurant_id: string;
  restaurant_name: string;
  items: Dish[];
  subtotal: number;
  delivery_fee: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  remaining_budget?: number;
  over_budget_amount?: number;
  explanation?: string;
  [key: string]: unknown;
}

export interface DeliveryFilterInfo {
  location: {
    has_location: boolean;
    label: string;
    city: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    source: string;
  };
  deliverable_only: boolean;
  verified_count?: number;
  unverified_city_count?: number;
  excluded_out_of_range: number;
  excluded_other_city?: number;
  excluded_unverified: number;
  message: string;
}

export interface DashboardData {
  user: User;
  ai_mode: string;
  dataset_loaded: boolean;
  restaurant_count: number;
  dish_count: number;
  recommended_dishes: Dish[];
  delivery_location?: {
    label: string;
    has_location: boolean;
    source: string;
    deliverable_restaurant_count: number;
  };
  available_restaurants: Array<{
    id: string;
    name: string;
    city: string;
    cuisines: string[];
    rating: number | null;
    is_open: boolean;
    is_veg_only: boolean;
    is_jain_friendly: boolean;
    avg_delivery_time_min: number | null;
    distance_km?: number | null;
    delivery_status?: string | null;
    image_url?: string | null;
    dish_count: number;
  }>;
  recently_ordered_dishes: CartItem[];
  cart: Cart;
  active_orders: Array<{
    id: string;
    restaurant_name: string;
    status: string;
    total_amount: number;
    created_at: string;
  }>;
  loyalty: {
    points: number;
    completed_orders: number;
    orders_until_next_milestone: number;
    milestone_target: number;
  };
  available_discounts: Coupon[];
  budget_summary: {
    default_budget: number | null;
    recent_spend_total: number;
    active_cart_total: number;
  };
}
