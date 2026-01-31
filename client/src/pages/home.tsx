import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Package, Search, Backpack, Briefcase, Shield, Box, Wrench, Eye, EyeOff, ChevronUp } from 'lucide-react';
import { ProductCard } from '@/components/product-card';
import { ProductGridSkeleton } from '@/components/loading-skeleton';
import { EmptyState } from '@/components/empty-state';
import { BannerCarousel } from '@/components/banner-carousel';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAdminAuth } from '@/lib/admin-auth';
import type { Product } from '@shared/schema';
import { brands } from '@shared/schema';

const categories = [
  { id: 'all', name: 'Все', icon: Package },
  { id: 'backpacks', name: 'Рюкзаки', icon: Backpack },
  { id: 'bags', name: 'Сумки', icon: Briefcase },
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
  const [showHidden, setShowHidden] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const { isSuperAdmin } = useAdminAuth();

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  const { data: products, isLoading, error } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  const { data: stockData } = useQuery<Record<string, number>>({
    queryKey: ['/api/stock'],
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
      
      // Check if product has any variant in stock
      const hasStock = stockData ? product.variants?.some(v => {
        const stock = stockData[v.sku] || 0;
        return stock > 0;
      }) : true; // If no stock data, show all
      
      // Superadmin with showHidden can see all products
      const matchesStock = showHidden || hasStock;
      
      return matchesSearch && matchesCategory && matchesBrand && matchesStock;
    });
  }, [products, searchQuery, selectedCategory, selectedBrand, stockData, showHidden]);

  const hiddenCount = useMemo(() => {
    if (!products || !stockData) return 0;
    return products.filter(product => {
      const hasStock = product.variants?.some(v => (stockData[v.sku] || 0) > 0);
      return !hasStock;
    }).length;
  }, [products, stockData]);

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
      
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Поиск товаров..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search"
          />
        </div>
        {isSuperAdmin && hiddenCount > 0 && (
          <Button
            variant={showHidden ? "default" : "outline"}
            size="icon"
            onClick={() => setShowHidden(!showHidden)}
            title={showHidden ? "Скрыть товары без наличия" : `Показать скрытые (${hiddenCount})`}
            data-testid="button-toggle-hidden"
          >
            {showHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </Button>
        )}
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
            <ProductCard key={product.id} product={product} stockData={isSuperAdmin ? stockData : undefined} />
          ))}
        </div>
      )}

      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-20 right-3 w-10 h-10 bg-primary text-primary-foreground rounded-full shadow-lg flex items-center justify-center z-50 transition-opacity hover:opacity-80"
          data-testid="button-scroll-top"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
