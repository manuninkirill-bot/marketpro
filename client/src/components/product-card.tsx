import { Link } from 'wouter';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Product, ProductVariant } from '@shared/schema';

interface ProductCardProps {
  product: Product;
  stockData?: Record<string, number>;
}

export function ProductCard({ product, stockData }: ProductCardProps) {
  const variants = product.variants as ProductVariant[];
  const firstVariant = variants[0];
  const firstImage = firstVariant?.images[0];
  const minPrice = Math.min(...variants.map((v) => v.price));
  
  const totalStock = stockData 
    ? variants.reduce((sum, v) => sum + (stockData[v.sku] || 0), 0) 
    : null;
  const maxPrice = Math.max(...variants.map((v) => v.price));
  const hasMultipleVariants = variants.length > 1;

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
          {hasMultipleVariants && (
            <Badge
              variant="default"
              className="absolute top-1 right-1 text-[10px] px-1 py-0"
              data-testid={`badge-variants-${product.id}`}
            >
              {variants.length} вариантов
            </Badge>
          )}
        </div>
        <div className="p-1">
          <h3
            className="font-medium text-[10px] line-clamp-2 leading-tight mb-0.5"
            data-testid={`text-product-name-${product.id}`}
          >
            {product.name}
          </h3>
          <div className="flex items-center justify-between gap-1">
            <span
              className="font-semibold text-xs text-foreground"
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
