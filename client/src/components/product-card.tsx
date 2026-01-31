import { Link } from 'wouter';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ColorPicker } from '@/components/color-picker';
import { useAdminAuth } from '@/lib/admin-auth';
import { useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import type { Product, ProductVariant } from '@shared/schema';

interface ProductCardProps {
  product: Product;
  stockData?: Record<string, number>;
}

function pluralize(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  if (abs >= 11 && abs <= 19) return many;
  const last = abs % 10;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

function getColorHex(colorName: string): string {
  const name = (colorName || '').toLowerCase().trim();
  const colorMap: Record<string, string> = {
    'black': '#1a1a1a',
    'черный': '#1a1a1a',
    'чёрный': '#1a1a1a',
    'white': '#ffffff',
    'белый': '#ffffff',
    'red': '#dc2626',
    'красный': '#dc2626',
    'blue': '#2563eb',
    'синий': '#2563eb',
    'navy': '#1e3a5f',
    'green': '#16a34a',
    'зеленый': '#16a34a',
    'зелёный': '#16a34a',
    'olive': '#6b7c3f',
    'олива': '#6b7c3f',
    'оливковый': '#6b7c3f',
    'khaki': '#c3b091',
    'хаки': '#c3b091',
    'tan': '#d2b48c',
    'coyote': '#8b7355',
    'койот': '#8b7355',
    'brown': '#8b4513',
    'коричневый': '#8b4513',
    'grey': '#6b7280',
    'gray': '#6b7280',
    'серый': '#6b7280',
    'orange': '#ea580c',
    'оранжевый': '#ea580c',
    'yellow': '#eab308',
    'желтый': '#eab308',
    'жёлтый': '#eab308',
    'pink': '#ec4899',
    'розовый': '#ec4899',
    'purple': '#9333ea',
    'фиолетовый': '#9333ea',
    'multicam': 'linear-gradient(45deg, #5c4033, #8b7355, #6b7c3f)',
    'мультикам': 'linear-gradient(45deg, #5c4033, #8b7355, #6b7c3f)',
    'ranger green': '#4a5d4a',
    'adaptive green': '#5a6b4a',
    'shadow grey': '#4a4a4a',
    'shadow gray': '#4a4a4a',
    'stone': '#8a8a7a',
    'stonewash': '#7a8a9a',
    'flecktarn': 'linear-gradient(45deg, #3d4a3d, #5a6b4a, #4a5d4a)',
    'flectarn': 'linear-gradient(45deg, #3d4a3d, #5a6b4a, #4a5d4a)',
    'cce': 'linear-gradient(45deg, #4a5a4a, #6b7b5a, #5a6b4a)',
    'woodland': 'linear-gradient(45deg, #3d4a3d, #5a6b4a, #4a3d3d)',
    'atacs': 'linear-gradient(45deg, #8b7355, #a08060, #6b5545)',
    'pencott': 'linear-gradient(45deg, #6b8e23, #8b9b63, #5a7a23)',
    'tiger stripe': 'linear-gradient(45deg, #556b2f, #4a5a2a, #3d4a25)',
    'vegetato': '#6b7b3d',
    'rhodesian': '#7c6955',
    'tropic': '#3d5c3d',
    'arid': '#c3b091',
    'desert': '#d2b48c',
    'sand': '#e6d5a8',
    'taiga': '#4a5d4a',
    'alpine': '#6b7b8b',
    'urban': '#5a5a5a',
    'night': '#2a2a3a',
    'lava': '#8b0000',
    'crimson': '#dc143c',
    'earth': '#8b6914',
    'clay': '#b8733d',
    'standard': '#9ca3af',
    'стандартный': '#9ca3af',
    'default': '#9ca3af',
  };
  
  for (const [key, value] of Object.entries(colorMap)) {
    if (name.includes(key)) return value;
  }
  return '#9ca3af';
}

export function ProductCard({ product, stockData }: ProductCardProps) {
  const { isAdmin } = useAdminAuth();
  const variants = product.variants as ProductVariant[];
  const firstVariant = variants[0];
  const firstImage = firstVariant?.images[0];
  const minPrice = Math.min(...variants.map((v) => v.price));
  
  const totalStock = stockData 
    ? variants.reduce((sum, v) => sum + (stockData[v.sku] || 0), 0) 
    : null;
  const maxPrice = Math.max(...variants.map((v) => v.price));
  const variantLabel = `${variants.length} ${pluralize(variants.length, 'вариант', 'варианта', 'вариантов')}`;

  const updateColorMutation = useMutation({
    mutationFn: async ({ variantIndex, newColor }: { variantIndex: number; newColor: string }) => {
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

  return (
    <Link href={`/product/${product.id}`} data-testid={`link-product-${product.id}`}>
      <Card
        className="overflow-hidden cursor-pointer border-2 border-primary/40 hover:border-primary h-full"
        data-testid={`card-product-${product.id}`}
      >
        <div className="aspect-square relative bg-muted" data-testid={`img-container-${product.id}`}>
          {firstImage ? (
            <img
              src={firstImage}
              alt={product.name}
              className="w-full h-full object-cover"
              loading="lazy"
              data-testid={`img-product-${product.id}`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-muted-foreground text-xs" data-testid={`text-no-image-${product.id}`}>
                Нет фото
              </span>
            </div>
          )}
          <Badge
            variant="default"
            className="absolute top-1 right-1 text-[10px] px-1 py-0"
            data-testid={`badge-variants-${product.id}`}
          >
            {variantLabel}
          </Badge>
        </div>
        <div className="p-1 flex flex-col h-[72px]">
          <h3
            className="font-medium text-[10px] line-clamp-2 leading-tight mb-0.5"
            data-testid={`text-product-name-${product.id}`}
          >
            {product.name}
          </h3>
          <div className="flex items-center gap-1 mb-0.5 flex-wrap">
            {variants.slice(0, 5).map((v, i) => (
              isAdmin ? (
                <div 
                  key={i} 
                  onClick={(e) => e.preventDefault()}
                  data-testid={`color-edit-${product.id}-${i}`}
                >
                  <ColorPicker
                    currentColor={v.color}
                    currentHex={getColorHex(v.color || '')}
                    size="sm"
                    onSave={(newColor) => updateColorMutation.mutate({ variantIndex: i, newColor })}
                  />
                </div>
              ) : (
                <div
                  key={i}
                  className="w-2.5 h-2.5 rounded-full border border-gray-300 flex-shrink-0"
                  style={{ background: getColorHex(v.color || '') }}
                  title={v.color || 'Стандартный'}
                  data-testid={`color-dot-${product.id}-${i}`}
                />
              )
            ))}
            {variants.length > 5 && (
              <span className="text-[8px] text-muted-foreground">+{variants.length - 5}</span>
            )}
          </div>
          <div className="flex items-center justify-between gap-1 mt-auto">
            <span
              className="font-semibold text-sm text-foreground"
              data-testid={`text-price-${product.id}`}
            >
              {minPrice === maxPrice
                ? `${minPrice.toLocaleString('ru-RU')} ₽`
                : `от ${minPrice.toLocaleString('ru-RU')} ₽`}
            </span>
            {totalStock !== null && (
              <span 
                className={`text-[10px] ${totalStock > 0 ? 'text-green-600' : 'text-red-500'}`}
                data-testid={`text-stock-${product.id}`}
              >
                {totalStock > 0 ? `${totalStock} шт` : 'Нет'}
              </span>
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
}
