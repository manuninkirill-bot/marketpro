import { useEffect } from 'react';
import { useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CartItemCard } from '@/components/cart-item';
import { EmptyState } from '@/components/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useCart } from '@/lib/cart';
import { getTelegram, showBackButton, hideBackButton, hapticFeedback } from '@/lib/telegram';
import type { Product } from '@shared/schema';

export default function Cart() {
  const [, navigate] = useLocation();
  const { items, getTotal, getCartWithProducts, clearCart } = useCart();

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  useEffect(() => {
    const handleBack = () => {
      navigate('/');
    };
    showBackButton(handleBack);
    return () => {
      hideBackButton();
    };
  }, [navigate]);

  const cartItems = products ? getCartWithProducts(products) : [];
  const total = products ? getTotal(products) : 0;
  const isEmpty = items.length === 0;

  const handleCheckout = () => {
    hapticFeedback('success');
    
    const tg = getTelegram();
    if (tg) {
      const orderData = {
        items: cartItems.map((item) => ({
          name: item.product.name,
          variant: item.variant.color || item.variant.sku,
          sku: item.variant.sku,
          quantity: item.quantity,
          price: item.variant.price,
          total: item.variant.price * item.quantity,
        })),
        total,
        itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      };

      tg.sendData(JSON.stringify(orderData));
    } else {
      const orderText = cartItems
        .map(
          (item) =>
            `${item.product.name} (${item.variant.color || item.variant.sku}) x${item.quantity} = ${(item.variant.price * item.quantity).toLocaleString('ru-RU')} ₽`
        )
        .join('\n');

      const message = `Заказ:\n${orderText}\n\nИтого: ${total.toLocaleString('ru-RU')} ₽`;
      
      alert(`Заказ сформирован!\n\n${message}`);
      clearCart();
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-3" data-testid="cart-loading">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-md" />
        ))}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="p-4" data-testid="cart-empty">
        <EmptyState
          icon={ShoppingBag}
          title="Корзина пуста"
          description="Добавьте товары из каталога, чтобы оформить заказ."
        />
        <div className="flex justify-center mt-4">
          <Button 
            variant="outline" 
            onClick={() => navigate('/')}
            data-testid="button-go-to-catalog"
          >
            Перейти в каталог
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="cart-page">
      <div className="p-4 space-y-3">
        {cartItems.map((item) => (
          <CartItemCard
            key={`${item.productId}-${item.variantId}`}
            item={item}
          />
        ))}
      </div>

      <div className="mt-4 p-4 bg-background border-t border-border">
        <div className="flex items-center justify-between gap-4 mb-3">
          <span className="text-muted-foreground" data-testid="text-item-count">
            {items.reduce((sum, item) => sum + item.quantity, 0)} товаров
          </span>
          <span className="text-xl font-bold" data-testid="text-cart-total">
            {total.toLocaleString('ru-RU')} ₽
          </span>
        </div>
        <div className="flex justify-center">
          <Button
            className="px-12"
            size="lg"
            onClick={handleCheckout}
            data-testid="button-checkout"
          >
            Оформить заказ
            <ArrowRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </div>
    </div>
  );
}
