import { useState, useEffect } from 'react';
import { useRoute, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { ShoppingCart, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProductGallery } from '@/components/product-gallery';
import { VariantSelector } from '@/components/variant-selector';
import { ProductDetailSkeleton } from '@/components/loading-skeleton';
import { EmptyState } from '@/components/empty-state';
import { useCart } from '@/lib/cart';
import { hapticFeedback, showBackButton, hideBackButton } from '@/lib/telegram';
import type { Product, ProductVariant } from '@shared/schema';

export default function ProductDetail() {
  const [, params] = useRoute('/product/:id');
  const [, navigate] = useLocation();
  const { addItem } = useCart();
  
  const productId = params?.id;

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  const product = products?.find((p) => p.id === productId);
  const variants = (product?.variants || []) as ProductVariant[];
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);

  useEffect(() => {
    if (variants.length > 0 && !selectedVariant) {
      setSelectedVariant(variants[0]);
    }
  }, [variants, selectedVariant]);

  useEffect(() => {
    const handleBack = () => {
      navigate('/');
    };
    showBackButton(handleBack);
    return () => {
      hideBackButton();
    };
  }, [navigate]);

  const handleAddToCart = () => {
    if (!product || !selectedVariant) return;
    hapticFeedback('success');
    addItem(product.id, selectedVariant.id);
  };

  if (isLoading) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <div className="p-4">
        <EmptyState
          icon={Package}
          title="Товар не найден"
          description="Возможно, товар был удален или вы перешли по неверной ссылке."
        />
      </div>
    );
  }

  const currentImages = selectedVariant?.images || variants[0]?.images || [];

  return (
    <div className="pb-24" data-testid="product-detail-page">
      <div className="p-4 space-y-4">
        <ProductGallery images={currentImages} productName={product.name} />

        <div className="space-y-3">
          <h1
            className="text-xl font-semibold leading-tight"
            data-testid="text-product-title"
          >
            {product.name}
          </h1>

          {selectedVariant && (
            <div className="flex items-center gap-3 flex-wrap">
              <span
                className="text-2xl font-bold"
                data-testid="text-product-price"
              >
                {selectedVariant.price.toLocaleString('ru-RU')} ₽
              </span>
              <Badge variant="secondary" className="text-xs" data-testid="badge-sku">
                Арт: {selectedVariant.sku}
              </Badge>
            </div>
          )}

          <VariantSelector
            variants={variants}
            selectedVariant={selectedVariant}
            onSelect={setSelectedVariant}
          />

          <div className="pt-2">
            <h2 className="font-medium mb-2" data-testid="text-description-label">Описание</h2>
            <p
              className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed"
              data-testid="text-product-description"
            >
              {product.description}
            </p>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t border-border safe-bottom">
        <Button
          className="w-full"
          size="lg"
          onClick={handleAddToCart}
          disabled={!selectedVariant}
          data-testid="button-add-to-cart"
        >
          <ShoppingCart className="w-5 h-5 mr-2" />
          Добавить в корзину
        </Button>
      </div>
    </div>
  );
}
