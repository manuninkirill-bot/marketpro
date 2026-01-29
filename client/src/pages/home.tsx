import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { ProductCard } from '@/components/product-card';
import { ProductGridSkeleton } from '@/components/loading-skeleton';
import { EmptyState } from '@/components/empty-state';
import { BannerCarousel } from '@/components/banner-carousel';
import type { Product } from '@shared/schema';

export default function Home() {
  const { data: products, isLoading, error } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  if (isLoading) {
    return <ProductGridSkeleton count={6} />;
  }

  if (error) {
    return (
      <div className="p-4" data-testid="catalog-error">
        <EmptyState
          icon={Package}
          title="Ошибка загрузки"
          description="Не удалось загрузить товары. Попробуйте обновить страницу."
        />
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="p-4" data-testid="catalog-empty">
        <EmptyState
          icon={Package}
          title="Товары не найдены"
          description="В данный момент каталог пуст."
        />
      </div>
    );
  }

  return (
    <div className="p-2 space-y-3" data-testid="catalog-page">
      <BannerCarousel />
      <div className="grid grid-cols-3 gap-1">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
