import axios from 'axios';
import type {
  AuthResponse,
  Cart,
  ChatSessionSummary,
  CustomizationSelection,
  DashboardData,
  DatasetStatus,
  DeliveryFilterInfo,
  Dish,
  Order,
  OrderPreview,
  Restaurant,
  Review,
  RewardsSummary,
  User,
} from '../types';

export const TOKEN_STORAGE_KEY = 'twiggy_genie_token';

// Use relative URL by default so Vite proxy handles /api in dev cleanly; allow override via VITE_API_BASE_URL
const baseURL = import.meta.env.VITE_API_BASE_URL || '';

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export const authApi = {
  register: (payload: Record<string, unknown>) =>
    api.post<AuthResponse>('/api/auth/register', payload).then((r) => r.data),
  login: (
    email: string,
    password: string,
    options?: { expected_role?: string; restaurant_id?: string }
  ) =>
    api
      .post<AuthResponse>('/api/auth/login', {
        email,
        password,
        ...(options?.expected_role ? { expected_role: options.expected_role } : {}),
        ...(options?.restaurant_id !== undefined ? { restaurant_id: options.restaurant_id } : {}),
      })
      .then((r) => r.data),
  logout: () => api.post('/api/auth/logout').then((r) => r.data),
  me: () => api.get<User>('/api/auth/me').then((r) => r.data),
};

export const userApi = {
  getProfile: () => api.get<User>('/api/users/profile').then((r) => r.data),
  updateProfile: (payload: Partial<User>) =>
    api.put<User>('/api/users/profile', payload).then((r) => r.data),
  getDashboard: () => api.get<DashboardData>('/api/users/dashboard').then((r) => r.data),
};

export const catalogApi = {
  getDatasetStatus: () => api.get<DatasetStatus>('/api/dataset-status').then((r) => r.data),
  getProfileCities: () =>
    api.get<{ cities: string[]; count: number }>('/api/location/cities').then((r) => r.data),
  searchGrouped: (params?: Record<string, string | number | boolean | undefined>) =>
    api
      .get<{
        query: string;
        normalized_query?: string;
        parsed_filters: Record<string, unknown>;
        restaurants: Restaurant[];
        restaurant_count: number;
        dishes: Dish[];
        dish_count: number;
        delivery_filter?: DeliveryFilterInfo | null;
      }>('/api/search', { params })
      .then((r) => r.data),
  listRestaurants: (params?: Record<string, string | number | boolean | undefined>) =>
    api
      .get<{
        restaurants: Restaurant[];
        count: number;
        dish_count?: number;
        delivery_filter?: DeliveryFilterInfo | null;
      }>('/api/restaurants', { params })
      .then((r) => r.data),
  getRestaurant: (id: string) =>
    api.get<Restaurant>(`/api/restaurants/${encodeURIComponent(id)}`).then((r) => r.data),
  getRestaurantMenu: (id: string, params?: Record<string, string | number | undefined>) =>
    api
      .get<{ restaurant: Restaurant; menu: Dish[]; count: number }>(
        `/api/restaurants/${encodeURIComponent(id)}/menu`,
        { params }
      )
      .then((r) => r.data),
  searchDishes: (params?: Record<string, string | number | boolean | undefined>) =>
    api.get<{ dishes: Dish[]; count: number }>('/api/dishes', { params }).then((r) => r.data),
  getDish: (id: string) => api.get<Dish>(`/api/dishes/${encodeURIComponent(id)}`).then((r) => r.data),
  getRecommendations: (params?: Record<string, string | number | undefined>) =>
    api.get<{ recommendations: Dish[]; count: number }>('/api/recommendations', { params }).then((r) => r.data),
  planBudgetMeals: (payload: {
    budget: number;
    allow_over_budget?: boolean;
    city?: string;
    cuisine?: string;
    coupon_code?: string;
  }) => api.post<Record<string, unknown>>('/api/budget-planner', payload).then((r) => r.data),
};

export const cartApi = {
  getCart: (couponCode?: string) =>
    api.get<Cart>('/api/cart', { params: couponCode ? { coupon_code: couponCode } : undefined }).then((r) => r.data),
  addItem: (payload: {
    dish_id: string;
    quantity?: number;
    customization?: CustomizationSelection;
    notes?: string;
    replace_cart_if_different_restaurant?: boolean;
  }) => api.post<Cart>('/api/cart/items', payload).then((r) => r.data),
  updateItem: (
    itemId: number,
    payload: { quantity?: number; customization?: CustomizationSelection; notes?: string }
  ) => api.put<Cart>(`/api/cart/items/${itemId}`, payload).then((r) => r.data),
  removeItem: (itemId: number) => api.delete<Cart>(`/api/cart/items/${itemId}`).then((r) => r.data),
  clear: () => api.delete<Cart>('/api/cart/clear').then((r) => r.data),
};

export const ordersApi = {
  preview: (payload: {
    coupon_code?: string;
    delivery_address?: string;
    city?: string;
    customer_lat?: number | null;
    customer_lng?: number | null;
  }) => api.post<OrderPreview>('/api/orders/preview', payload).then((r) => r.data),
  place: (payload: {
    confirmation_id: string;
    special_instructions?: string;
    idempotency_key?: string;
    customer_lat?: number | null;
    customer_lng?: number | null;
  }) => api.post<Order>('/api/orders/place', payload).then((r) => r.data),
  list: () => api.get<{ orders: Order[]; count: number }>('/api/orders').then((r) => r.data),
  get: (orderId: string) => api.get<Order>(`/api/orders/${encodeURIComponent(orderId)}`).then((r) => r.data),
  advance: (orderId: string) =>
    api
      .post<{ order: Order; rewards: { awarded: boolean; points: number; milestone_coupon: string | null } }>(
        `/api/orders/${encodeURIComponent(orderId)}/advance`
      )
      .then((r) => r.data),
  cancel: (orderId: string, reason?: string) =>
    api.post<Order>(`/api/orders/${encodeURIComponent(orderId)}/cancel`, { reason }).then((r) => r.data),
  customerConfirm: (orderId: string) =>
    api
      .post<{ order: Order; rewards: Record<string, unknown> }>(
        `/api/orders/${encodeURIComponent(orderId)}/customer-confirm`
      )
      .then((r) => r.data),
  reportDispute: (
    orderId: string,
    payload: { dispute_type: 'NOT_RECEIVED' | 'RECEIVED_WITH_ISSUE'; customer_report: string }
  ) =>
    api
      .post<{ order: Order; dispute: Record<string, unknown> }>(
        `/api/orders/${encodeURIComponent(orderId)}/disputes`,
        payload
      )
      .then((r) => r.data),
  markEaten: (orderId: string) =>
    api.post<Order>(`/api/orders/${encodeURIComponent(orderId)}/mark-eaten`).then((r) => r.data),
};

export const rewardsApi = {
  getSummary: () => api.get<RewardsSummary>('/api/rewards').then((r) => r.data),
  applyPreview: (code: string, subtotal: number, deliveryFee = 35) =>
    api
      .get<{ applied: boolean; coupon_code: string | null; discount_amount: number; notes: string[] }>(
        '/api/rewards/apply-preview',
        { params: { code, subtotal, delivery_fee: deliveryFee } }
      )
      .then((r) => r.data),
};

export const reviewsApi = {
  create: (payload: {
    order_id: string;
    dish_id?: string;
    taste_rating: number;
    quantity_rating: number;
    packaging_rating: number;
    customization_accuracy_rating: number;
    feedback_text?: string;
  }) => api.post<Review>('/api/reviews', payload).then((r) => r.data),
  updateByOrder: (
    orderId: string,
    payload: {
      order_id: string;
      dish_id?: string;
      taste_rating: number;
      quantity_rating: number;
      packaging_rating: number;
      customization_accuracy_rating: number;
      feedback_text?: string;
    }
  ) => api.put<Review>(`/api/reviews/order/${encodeURIComponent(orderId)}`, payload).then((r) => r.data),
  listMine: () => api.get<{ reviews: Review[]; count: number }>('/api/reviews/mine').then((r) => r.data),
  listAll: () => api.get<{ reviews: Review[]; count: number }>('/api/reviews').then((r) => r.data),
};

export const adminApi = {
  getOverview: () =>
    api
      .get<{
        counts: Record<string, number>;
        total_order_value: number;
        order_status_breakdown: Record<string, number>;
        recent_audit_logs: Array<Record<string, unknown>>;
      }>('/api/admin/overview')
      .then((r) => r.data),
  listUsers: (role?: string) =>
    api.get<{ users: User[]; count: number }>('/api/admin/users', { params: role ? { role } : undefined }).then((r) => r.data),
  createUser: (payload: {
    full_name: string;
    email: string;
    password: string;
    role: string;
    assigned_restaurant_id?: string | null;
    city?: string;
  }) => api.post<User>('/api/admin/users', payload).then((r) => r.data),
  updateUserRole: (userId: number, payload: { role: string; assigned_restaurant_id?: string | null }) =>
    api.patch<User>(`/api/admin/users/${userId}/role`, payload).then((r) => r.data),
  listRestaurants: () =>
    api.get<{ restaurants: Array<Restaurant & { is_active: boolean; order_count: number; staff_count: number }>; count: number }>('/api/admin/restaurants').then((r) => r.data),
  createRestaurant: (payload: Record<string, unknown>) =>
    api.post('/api/admin/restaurants', payload).then((r) => r.data),
  updateRestaurant: (restaurantId: string, payload: Record<string, unknown>) =>
    api.put(`/api/admin/restaurants/${encodeURIComponent(restaurantId)}`, payload).then((r) => r.data),
  listOrders: (params?: { status?: string; restaurant_id?: string }) =>
    api.get<{ orders: Order[]; count: number }>('/api/admin/orders', { params }).then((r) => r.data),
  updateOrderStatus: (orderId: string, payload: { status: string; note?: string }) =>
    api.post<{ order: Order; rewards: Record<string, unknown> }>(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, payload).then((r) => r.data),
  getAuditLogs: (limit = 100) =>
    api.get<{ logs: Array<Record<string, unknown>>; count: number }>('/api/admin/audit-logs', { params: { limit } }).then((r) => r.data),
  listDisputes: (status?: string) =>
    api
      .get<{ disputes: Array<import('../types').DeliveryDispute>; count: number }>('/api/admin/disputes', {
        params: status ? { status } : undefined,
      })
      .then((r) => r.data),
  resolveDispute: (
    disputeId: number,
    payload: { resolution: 'UNDER_REVIEW' | 'RESOLVED_DELIVERED' | 'RESOLVED_REFUNDED' | 'RESOLVED_CANCELLED'; admin_note: string }
  ) =>
    api
      .post<{ dispute: import('../types').DeliveryDispute; order: Order; rewards: Record<string, unknown> }>(
        `/api/admin/disputes/${disputeId}/resolve`,
        payload
      )
      .then((r) => r.data),
  importDataset: (updateExisting = false) =>
    api
      .post<Record<string, unknown>>('/api/admin/import-dataset', null, {
        params: { update_existing: updateExisting },
      })
      .then((r) => r.data),
  getImportLogs: () => api.get<{ logs: Array<Record<string, unknown>> }>('/api/admin/import-logs').then((r) => r.data),
};

export const staffApi = {
  getDashboard: (restaurantId?: string) =>
    api
      .get<{
        restaurant: Restaurant;
        order_counts: Record<string, number>;
        total_orders: number;
        delivered_revenue: number;
        dish_count: number;
        available_dish_count: number;
        allowed_transitions: Record<string, string[]>;
      }>('/api/staff/dashboard', { params: restaurantId ? { restaurant_id: restaurantId } : undefined })
      .then((r) => r.data),
  listOrders: (params?: { status?: string; restaurant_id?: string }) =>
    api.get<{ restaurant_id: string; orders: Order[]; count: number }>('/api/staff/orders', { params }).then((r) => r.data),
  updateOrderStatus: (orderId: string, payload: { status: string; note?: string }) =>
    api
      .post<{ order: Order; rewards: Record<string, unknown> }>(
        `/api/staff/orders/${encodeURIComponent(orderId)}/status`,
        payload
      )
      .then((r) => r.data),
  claimDelivered: (orderId: string, note?: string) =>
    api
      .post<{ order: Order; rewards: Record<string, unknown> }>(
        `/api/staff/orders/${encodeURIComponent(orderId)}/claim-delivered`,
        { note }
      )
      .then((r) => r.data),
  verifyDeliveryOtp: (orderId: string, otp: string, note?: string) =>
    api
      .post<{ order: Order; rewards: Record<string, unknown> }>(
        `/api/staff/orders/${encodeURIComponent(orderId)}/confirm-delivery-otp`,
        { otp, note }
      )
      .then((r) => r.data),
  updateRestaurant: (payload: Record<string, unknown>, restaurantId?: string) =>
    api
      .patch('/api/staff/restaurant', payload, { params: restaurantId ? { restaurant_id: restaurantId } : undefined })
      .then((r) => r.data),
  getMenu: (restaurantId?: string) =>
    api
      .get<{ restaurant_id: string; dishes: Dish[]; count: number }>('/api/staff/menu', {
        params: restaurantId ? { restaurant_id: restaurantId } : undefined,
      })
      .then((r) => r.data),
  createDish: (payload: Record<string, unknown>, restaurantId?: string) =>
    api
      .post<Dish>('/api/staff/menu/dishes', payload, {
        params: restaurantId ? { restaurant_id: restaurantId } : undefined,
      })
      .then((r) => r.data),
  updateDish: (dishId: string, payload: Record<string, unknown>) =>
    api.put<Dish>(`/api/staff/menu/dishes/${encodeURIComponent(dishId)}`, payload).then((r) => r.data),
  deleteDish: (dishId: string) =>
    api.delete(`/api/staff/menu/dishes/${encodeURIComponent(dishId)}`).then((r) => r.data),
};

export const chatApi = {
  listSessions: () => api.get<{ sessions: ChatSessionSummary[] }>('/api/chat/sessions').then((r) => r.data),
  getSession: (sessionId: string) =>
    api
      .get<{
        id: string;
        title: string;
        constraints: Record<string, unknown>;
        messages: Array<{
          id: number;
          role: 'user' | 'assistant' | 'system';
          content: string;
          tool_calls: Array<Record<string, unknown>>;
          tool_results: Array<Record<string, unknown>>;
          food_cards: Dish[];
          confirmation: OrderPreview | null;
          created_at: string;
        }>;
      }>(`/api/chat/sessions/${encodeURIComponent(sessionId)}`)
      .then((r) => r.data),
  streamMessage: async (
    payload: { session_id?: string; message: string; confirmation_id?: string },
    handlers: {
      onStatus?: (data: { stage: string; message: string }) => void;
      onToolCall?: (tc: Record<string, unknown>) => void;
      onToolResult?: (tr: Record<string, unknown>) => void;
      onToken?: (text: string) => void;
      onFoodCards?: (items: Dish[]) => void;
      onRestaurantResults?: (items: Restaurant[]) => void;
      onConfirmation?: (conf: OrderPreview) => void;
      onCart?: (cart: Cart) => void;
      onDone?: (meta: { session_id: string; ai_mode: string; constraints: Record<string, unknown> }) => void;
    }
  ) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const resp = await fetch(`${baseURL}/api/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!resp.ok || !resp.body) {
      const errText = await resp.text().catch(() => '');
      throw new Error(errText || `Chat stream failed (${resp.status})`);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() || '';

      for (const chunk of chunks) {
        const lines = chunk.split('\n');
        let eventName = 'message';
        let dataRaw = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
        }
        if (!dataRaw) continue;
        let parsed: unknown;
        try {
          parsed = JSON.parse(dataRaw);
        } catch {
          continue;
        }
        switch (eventName) {
          case 'status':
            handlers.onStatus?.(parsed as { stage: string; message: string });
            break;
          case 'tool_call':
            handlers.onToolCall?.(parsed as Record<string, unknown>);
            break;
          case 'tool_result':
            handlers.onToolResult?.(parsed as Record<string, unknown>);
            break;
          case 'token':
            handlers.onToken?.((parsed as { text: string }).text || '');
            break;
          case 'restaurant_results':
            handlers.onRestaurantResults?.((parsed as { items: Restaurant[] }).items || []);
            break;
          case 'food_cards':
            handlers.onFoodCards?.((parsed as { items: Dish[] }).items || []);
            break;
          case 'confirmation':
            handlers.onConfirmation?.(parsed as OrderPreview);
            break;
          case 'cart':
            handlers.onCart?.(parsed as Cart);
            break;
          case 'done':
            handlers.onDone?.(
              parsed as { session_id: string; ai_mode: string; constraints: Record<string, unknown> }
            );
            break;
        }
      }
    }
  },
};
