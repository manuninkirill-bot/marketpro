import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Package, Search, Backpack, Briefcase, CircleDot, Shield, Box, Wrench } from 'lucide-react';
import { ProductCard } from '@/components/product-card';
import { ProductGridSkeleton } from '@/components/loading-skeleton';
import { EmptyState } from '@/components/empty-state';
import { BannerCarousel } from '@/components/banner-carousel';
import { Input } from '@/components/ui/input';
import type { Product } from '@shared/schema';
import { brands } from '@shared/schema';

const categories = [
  { id: 'all', name: 'Все', icon: Package },
  { id: 'backpacks', name: 'Рюкзаки', icon: Backpack },
  { id: 'bags', name: 'Сумки', icon: Briefcase },
  { id: 'belts', name: 'Ремни', icon: CircleDot },
  { id: 'vests', name: 'Разгрузки', icon: Shield },
  { id: 'pouches', name: 'Подсумки', icon: Box },
  { id: 'accessories', name: 'Аксессуары', icon: Wrench },
];

const brandFilters = ['Все бренды', ...brands] as const;

function fuzzySearch(text: string, query: string): boolean {
  const normalizedText = text.toLowerCase().trim();
  const normalizedQuery = query.toLowerCase().trim();
  
  if (!normalizedQuery) return true;
  
  const words = normalizedQuery.split(/\s+/);
  return words.every(word => normalizedText.includes(word));
}

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('Все бренды');
  
  const { data: products, isLoading, error } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  const filteredProducts = useMemo(() => {
    if (!products) return [];
    
    return products.filter(product => {
      const matchesSearch = fuzzySearch(product.name, searchQuery) || 
                           fuzzySearch(product.description || '', searchQuery) ||
                           fuzzySearch(product.category || '', searchQuery);
      
      const matchesCategory = selectedCategory === 'all' || 
                             product.category?.toLowerCase().includes(
                               categories.find(c => c.id === selectedCategory)?.name.toLowerCase() || ''
                             );
      
      const matchesBrand = selectedBrand === 'Все бренды' || 
                          product.brand === selectedBrand;
      
      return matchesSearch && matchesCategory && matchesBrand;
    });
  }, [products, searchQuery, selectedCategory, selectedBrand]);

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
      
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Поиск товаров..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
          data-testid="input-search"
        />
      </div>
      
      <div className="flex gap-1 overflow-x-auto pb-2 scrollbar-hide" data-testid="category-bar">
        {categories.map((category) => {
          const Icon = category.icon;
          const isActive = selectedCategory === category.id;
          return (
            <button
              key={category.id}
              onClick={() => setSelectedCategory(category.id)}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg min-w-[60px] transition-colors ${
                isActive 
                  ? 'bg-primary text-primary-foreground' 
                  : 'bg-muted/50 hover:bg-muted'
              }`}
              data-testid={`button-category-${category.id}`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium whitespace-nowrap">{category.name}</span>
            </button>
          );
        })}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-hide" data-testid="brand-bar">
        {brandFilters.map((brand) => {
          const isActive = selectedBrand === brand;
          return (
            <button
              key={brand}
              onClick={() => setSelectedBrand(brand)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                isActive 
                  ? 'bg-primary text-primary-foreground' 
                  : 'bg-muted/50 hover:bg-muted border border-border'
              }`}
              data-testid={`button-brand-${brand}`}
            >
              {brand}
            </button>
          );
        })}
      </div>
      
      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Ничего не найдено"
          description="Попробуйте изменить запрос или выбрать другую категорию"
        />
      ) : (
        <div className="grid grid-cols-3 gap-1">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
