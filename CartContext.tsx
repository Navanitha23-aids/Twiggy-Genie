import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cartApi } from '../api/client';
import type { Cart, CustomizationSelection } from '../types';
import { useAuth } from './AuthContext';

interface CartContextValue {
  cart: Cart | null;
  loading: boolean;
  refreshCart: (couponCode?: string) => Promise<void>;
  addItem: (payload: {
    dish_id: string;
    quantity?: number;
    customization?: CustomizationSelection;
    notes?: string;
    replace_cart_if_different_restaurant?: boolean;
  }) => Promise<Cart>;
  addToCart: (payload: {
    dish_id: string;
    quantity?: number;
    customization?: CustomizationSelection;
    notes?: string;
    replace_cart_if_different_restaurant?: boolean;
  }) => Promise<Cart>;
  updateItem: (
    itemId: number,
    payload: { quantity?: number; customization?: CustomizationSelection; notes?: string }
  ) => Promise<Cart>;
  removeItem: (itemId: number) => Promise<Cart>;
  clearCart: () => Promise<Cart>;
  setCartDirect: (cart: Cart | null) => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(
    async (couponCode?: string) => {
      if (!user) {
        setCart(null);
        return;
      }
      setLoading(true);
      try {
        const data = await cartApi.getCart(couponCode);
        setCart(data);
      } catch {
        // Keep existing state silently
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addItem = useCallback(
    async (payload: {
      dish_id: string;
      quantity?: number;
      customization?: CustomizationSelection;
      notes?: string;
      replace_cart_if_different_restaurant?: boolean;
    }) => {
      const updated = await cartApi.addItem(payload);
      setCart(updated);
      return updated;
    },
    []
  );

  const updateItem = useCallback(
    async (
      itemId: number,
      payload: { quantity?: number; customization?: CustomizationSelection; notes?: string }
    ) => {
      const updated = await cartApi.updateItem(itemId, payload);
      setCart(updated);
      return updated;
    },
    []
  );

  const removeItem = useCallback(async (itemId: number) => {
    const updated = await cartApi.removeItem(itemId);
    setCart(updated);
    return updated;
  }, []);

  const clearCart = useCallback(async () => {
    const updated = await cartApi.clear();
    setCart(updated);
    return updated;
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        refreshCart,
        addItem,
        addToCart: addItem,
        updateItem,
        removeItem,
        clearCart,
        setCartDirect: setCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
