import { Link } from 'wouter';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Product, ProductVariant } from '@shared/schema';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const variants = product.variants as ProductVariant[];
  const firstVariant = variants[0];
  const firstImage = firstVariant?.images[0];
  const minPrice = Math.min(...variants.map((v) => v.price));
  const maxPrice = Math.max(...variants.map((v) => v.price));
  const hasMultipleVariants = variants.length > 1;

  return (
    <Link href={`/product/${product.id}`} data-testid={`link-product-${product.id}`}>
      <Card
        className="overflow-hidden cursor-pointer"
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
              <span className="text-muted-foreground text-sm" data-testid={`text-no-image-${product.id}`}>
                Нет фото
              </span>
            </div>
          )}
          {hasMultipleVariants && (
            <Badge
              variant="secondary"
              className="absolute top-2 right-2 text-xs"
              data-testid={`badge-variants-${product.id}`}
            >
              {variants.length} вар.
            </Badge>
          )}
        </div>
        <div className="p-3">
          <h3
            className="font-medium text-sm line-clamp-2 leading-tight mb-2"
            data-testid={`text-product-name-${product.id}`}
          >
            {product.name}
          </h3>
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-semibold text-foreground"
              data-testid={`text-price-${product.id}`}
            >
              {minPrice === maxPrice
                ? `${minPrice.toLocaleString('ru-RU')} ₽`
                : `от ${minPrice.toLocaleString('ru-RU')} ₽`}
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}
