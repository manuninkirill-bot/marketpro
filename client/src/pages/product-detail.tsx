import { useState, useEffect } from 'react';
import { useRoute, useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ShoppingCart, Package, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProductGallery } from '@/components/product-gallery';
import { VariantSelector } from '@/components/variant-selector';
import { ProductDetailSkeleton } from '@/components/loading-skeleton';
import { EmptyState } from '@/components/empty-state';
import { useCart } from '@/lib/cart';
import { hapticFeedback, showBackButton, hideBackButton } from '@/lib/telegram';
import { apiRequest, queryClient } from '@/lib/queryClient';
import type { Product, ProductVariant } from '@shared/schema';

export default function ProductDetail() {
  const [, params] = useRoute('/product/:id');
  const [, navigate] = useLocation();
  const { addItem, isInCart } = useCart();
  
  const productId = params?.id;

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  const product = products?.find((p) => p.id === productId);
  const variants = (product?.variants || []) as ProductVariant[];
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);

  const updateColorMutation = useMutation({
    mutationFn: async ({ variantIndex, newColor }: { variantIndex: number; newColor: string }) => {
      if (!product) return;
      const updatedVariants = [...variants];
      updatedVariants[variantIndex] = { ...updatedVariants[variantIndex], color: newColor };
      return apiRequest('PATCH', `/api/admin/products/${product.id}`, {
        variants: updatedVariants
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/products'] });
    }
  });

  const handleColorChange = (variantIndex: number, newColor: string) => {
    updateColorMutation.mutate({ variantIndex, newColor });
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [productId]);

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
    <div data-testid="product-detail-page">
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

          <div className="flex justify-center py-3">
            {product && selectedVariant && isInCart(product.id, selectedVariant.id) ? (
              <Button
                className="px-8 bg-green-600 hover:bg-green-700"
                size="lg"
                onClick={() => navigate('/cart')}
                data-testid="button-in-cart"
              >
                <Check className="w-5 h-5 mr-2" />
                В корзине
              </Button>
            ) : (
              <Button
                className="px-8"
                size="lg"
                onClick={handleAddToCart}
                disabled={!selectedVariant}
                data-testid="button-add-to-cart"
              >
                <ShoppingCart className="w-5 h-5 mr-2" />
                Добавить в корзину
              </Button>
            )}
          </div>

          <VariantSelector
            variants={variants}
            selectedVariant={selectedVariant}
            onSelect={setSelectedVariant}
            onColorChange={handleColorChange}
          />

          <div className="pt-4 border-t border-border">
            <h2 className="font-semibold text-base mb-3" data-testid="text-description-label">Описание</h2>
            <p
              className="text-sm text-foreground/80 whitespace-pre-line leading-6"
              data-testid="text-product-description"
            >
              {product.description}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
