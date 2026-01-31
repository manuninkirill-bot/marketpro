import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ShoppingBag, ArrowRight, CheckCircle, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CartItemCard } from '@/components/cart-item';
import { EmptyState } from '@/components/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useCart } from '@/lib/cart';
import { getTelegram, showBackButton, hideBackButton, hapticFeedback } from '@/lib/telegram';
import { apiRequest } from '@/lib/queryClient';
import { useAdminAuth } from '@/lib/admin-auth';
import type { Product } from '@shared/schema';

export default function Cart() {
  const [, navigate] = useLocation();
  const { items, getTotal, getCartWithProducts, clearCart } = useCart();
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [customChatId, setCustomChatId] = useState('');
  const { isAdmin } = useAdminAuth();
  
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    city: '',
    cdekPoint: ''
  });

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  useEffect(() => {
    const handleBack = () => {
      if (showOrderForm) {
        setShowOrderForm(false);
      } else {
        navigate('/');
      }
    };
    showBackButton(handleBack);
    return () => {
      hideBackButton();
    };
  }, [navigate, showOrderForm]);

  const cartItems = products ? getCartWithProducts(products) : [];
  const total = products ? getTotal(products) : 0;
  const isEmpty = items.length === 0;

  const sendOrderMutation = useMutation({
    mutationFn: async (orderData: {
      customer: typeof formData;
      items: Array<{
        name: string;
        variant: string;
        sku: string;
        quantity: number;
        price: number;
        total: number;
      }>;
      total: number;
      customChatId?: string;
    }) => {
      return apiRequest('POST', '/api/orders/telegram', orderData);
    },
    onSuccess: () => {
      hapticFeedback('success');
      clearCart();
      setOrderPlaced(true);
      setShowOrderForm(false);
    },
    onError: () => {
      hapticFeedback('error');
    }
  });

  const handleShowForm = () => {
    hapticFeedback('impact');
    setShowOrderForm(true);
  };

  const handleSubmitOrder = () => {
    if (!formData.fullName || !formData.phone || !formData.city || !formData.cdekPoint) {
      hapticFeedback('error');
      return;
    }

    const orderData = {
      customer: formData,
      items: cartItems.map((item) => ({
        name: item.product.name,
        variant: item.variant.color || item.variant.sku,
        sku: item.variant.sku,
        quantity: item.quantity,
        price: item.variant.price,
        total: item.variant.price * item.quantity,
      })),
      total,
      ...(isAdmin && customChatId ? { customChatId } : {}),
    };

    sendOrderMutation.mutate(orderData);

    const tg = getTelegram();
    if (tg) {
      tg.sendData(JSON.stringify(orderData));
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

  if (orderPlaced) {
    return (
      <div className="p-4 flex flex-col items-center justify-center min-h-[60vh]" data-testid="order-success">
        <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
        <h2 className="text-xl font-semibold text-center mb-2">Ваш заказ оформлен!</h2>
        <p className="text-center text-muted-foreground mb-6">
          Ваш заказ оформлен и отправлен менеджеру, продолжите в телеграмм для уточнения реквизитов для оплаты @jorriko
        </p>
        <Button 
          variant="outline" 
          onClick={() => navigate('/')}
          data-testid="button-continue-shopping"
        >
          Вернуться в каталог
        </Button>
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

  if (showOrderForm) {
    return (
      <div className="p-4" data-testid="order-form">
        <h2 className="text-lg font-semibold mb-4">Данные для отправки СДЭК</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Для отправки СДЭК с наложенным платежом заполните данные:
        </p>
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="fullName">ФИО</Label>
            <Input
              id="fullName"
              placeholder="Иванов Иван Иванович"
              value={formData.fullName}
              onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
              data-testid="input-fullname"
            />
          </div>
          
          <div>
            <Label htmlFor="phone">Телефон</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="+7 (999) 123-45-67"
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
              data-testid="input-phone"
            />
          </div>
          
          <div>
            <Label htmlFor="city">Город</Label>
            <Input
              id="city"
              placeholder="Москва"
              value={formData.city}
              onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
              data-testid="input-city"
            />
          </div>
          
          <div>
            <Label htmlFor="cdekPoint">Пункт СДЭК (или адрес)</Label>
            <Input
              id="cdekPoint"
              placeholder="Адрес пункта выдачи или курьерской доставки"
              value={formData.cdekPoint}
              onChange={(e) => setFormData(prev => ({ ...prev, cdekPoint: e.target.value }))}
              data-testid="input-cdek-point"
            />
          </div>

          {isAdmin && (
            <div className="mt-4 p-3 border border-dashed border-primary/50 rounded-md">
              <Label htmlFor="customChatId" className="text-primary">Получатель заказа (Telegram)</Label>
              <Input
                id="customChatId"
                placeholder="Chat ID, @username канала или группы"
                value={customChatId}
                onChange={(e) => setCustomChatId(e.target.value)}
                className="mt-1"
                data-testid="input-custom-chat-id"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Оставьте пустым для отправки по умолчанию (@jorriko)
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 p-3 bg-muted rounded-md">
          <div className="flex justify-between mb-2">
            <span className="text-muted-foreground">Товаров:</span>
            <span>{items.reduce((sum, item) => sum + item.quantity, 0)} шт</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Итого:</span>
            <span>{total.toLocaleString('ru-RU')} ₽</span>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => setShowOrderForm(false)}
            data-testid="button-back-to-cart"
          >
            Назад
          </Button>
          <Button
            className="flex-1"
            onClick={handleSubmitOrder}
            disabled={sendOrderMutation.isPending || !formData.fullName || !formData.phone || !formData.city || !formData.cdekPoint}
            data-testid="button-send-order"
          >
            {sendOrderMutation.isPending ? 'Отправка...' : 'Отправить заказ'}
            <Send className="w-4 h-4 ml-2" />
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
            onClick={handleShowForm}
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
