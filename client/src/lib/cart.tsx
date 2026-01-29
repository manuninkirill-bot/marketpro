import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { CartItem, Product, ProductVariant, CartItemWithProduct } from '@shared/schema';
import { hapticFeedback } from './telegram';

interface CartContextType {
  items: CartItem[];
  addItem: (productId: string, variantId: string) => void;
  removeItem: (productId: string, variantId: string) => void;
  updateQuantity: (productId: string, variantId: string, quantity: number) => void;
  clearCart: () => void;
  getItemCount: () => number;
  getTotal: (products: Product[]) => number;
  getCartWithProducts: (products: Product[]) => CartItemWithProduct[];
  isInCart: (productId: string, variantId: string) => boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'tacstore_cart';

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      if (stored) {
        try {
          return JSON.parse(stored);
        } catch {
          return [];
        }
      }
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = (productId: string, variantId: string) => {
    hapticFeedback('light');
    setItems((prev) => {
      const existing = prev.find(
        (item) => item.productId === productId && item.variantId === variantId
      );
      if (existing) {
        return prev.map((item) =>
          item.productId === productId && item.variantId === variantId
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { productId, variantId, quantity: 1 }];
    });
  };

  const removeItem = (productId: string, variantId: string) => {
    hapticFeedback('medium');
    setItems((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.variantId === variantId)
      )
    );
  };

  const updateQuantity = (productId: string, variantId: string, quantity: number) => {
    hapticFeedback('selection');
    if (quantity <= 0) {
      removeItem(productId, variantId);
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantId === variantId
          ? { ...item, quantity }
          : item
      )
    );
  };

  const clearCart = () => {
    hapticFeedback('medium');
    setItems([]);
  };

  const getItemCount = () => {
    return items.reduce((sum, item) => sum + item.quantity, 0);
  };

  const getTotal = (products: Product[]) => {
    return items.reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId);
      const variants = (product?.variants || []) as ProductVariant[];
      const variant = variants.find((v) => v.id === item.variantId);
      return sum + (variant?.price || 0) * item.quantity;
    }, 0);
  };

  const getCartWithProducts = (products: Product[]): CartItemWithProduct[] => {
    return items
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        const variants = (product?.variants || []) as ProductVariant[];
        const variant = variants.find((v) => v.id === item.variantId);
        if (!product || !variant) return null;
        return { ...item, product, variant };
      })
      .filter((item): item is CartItemWithProduct => item !== null);
  };

  const isInCart = (productId: string, variantId: string) => {
    return items.some(
      (item) => item.productId === productId && item.variantId === variantId
    );
  };

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        getItemCount,
        getTotal,
        getCartWithProducts,
        isInCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
