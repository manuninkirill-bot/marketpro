import { Minus, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CartItemWithProduct } from '@shared/schema';
import { useCart } from '@/lib/cart';

interface CartItemCardProps {
  item: CartItemWithProduct;
}

export function CartItemCard({ item }: CartItemCardProps) {
  const { updateQuantity, removeItem } = useCart();
  const firstImage = item.variant.images[0];

  return (
    <div
      className="flex gap-3 p-3 bg-card rounded-md border border-card-border"
      data-testid={`cart-item-${item.productId}-${item.variantId}`}
    >
      <div 
        className="w-20 h-20 flex-shrink-0 rounded-md overflow-hidden bg-muted"
        data-testid={`cart-item-image-container-${item.variantId}`}
      >
        {firstImage ? (
          <img
            src={firstImage}
            alt={item.product.name}
            className="w-full h-full object-cover"
            data-testid={`cart-item-image-${item.variantId}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">
            <span data-testid={`cart-item-no-image-${item.variantId}`}>Нет фото</span>
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <h4 
            className="font-medium text-sm line-clamp-2 leading-tight"
            data-testid={`cart-item-name-${item.variantId}`}
          >
            {item.product.name}
          </h4>
          {item.variant.color && (
            <span 
              className="text-xs text-muted-foreground"
              data-testid={`cart-item-color-${item.variantId}`}
            >
              {item.variant.color}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1" data-testid={`cart-item-quantity-controls-${item.variantId}`}>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                updateQuantity(item.productId, item.variantId, item.quantity - 1)
              }
              data-testid={`button-decrease-${item.variantId}`}
            >
              <Minus className="h-3 w-3" />
            </Button>
            <span
              className="w-8 text-center font-medium text-sm"
              data-testid={`text-quantity-${item.variantId}`}
            >
              {item.quantity}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                updateQuantity(item.productId, item.variantId, item.quantity + 1)
              }
              data-testid={`button-increase-${item.variantId}`}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>

          <div className="flex items-center gap-2" data-testid={`cart-item-price-section-${item.variantId}`}>
            <span 
              className="font-semibold text-sm"
              data-testid={`cart-item-total-${item.variantId}`}
            >
              {(item.variant.price * item.quantity).toLocaleString('ru-RU')} ₽
            </span>
            <Button
              size="icon"
              variant="ghost"
              className="text-destructive"
              onClick={() => removeItem(item.productId, item.variantId)}
              data-testid={`button-remove-${item.variantId}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
