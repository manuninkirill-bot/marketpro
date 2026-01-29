import { useQuery } from '@tanstack/react-query';
import { Package, ShoppingCart, TrendingUp, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import type { Product, ProductVariant } from '@shared/schema';

export default function Dashboard() {
  const { toast } = useToast();
  const { data: products, isLoading, error } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  if (error) {
    console.error('Dashboard query error:', error);
  }

  const handleRefresh = async () => {
    try {
      await apiRequest('POST', '/api/products/refresh');
      queryClient.invalidateQueries({ queryKey: ['/api/products'] });
      toast({
        title: "Обновлено",
        description: "Данные товаров успешно синхронизированы с GitHub",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: "Не удалось обновить данные",
      });
    }
  };

  const totalProducts = products?.length || 0;
  const totalVariants = products?.reduce((sum, p) => {
    const variants = (p.variants || []) as ProductVariant[];
    return sum + variants.length;
  }, 0) || 0;
  const averagePrice = products?.length 
    ? Math.round(products.reduce((sum, p) => {
        const variants = (p.variants || []) as ProductVariant[];
        return sum + (variants.length > 0 ? Math.min(...variants.map(v => v.price)) : 0);
      }, 0) / products.length)
    : 0;

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded-md" />
          ))}
        </div>
        <div className="h-64 bg-muted animate-pulse rounded-md" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 flex flex-col items-center justify-center min-h-[50vh] text-center space-y-4">
        <h2 className="text-xl font-semibold">Ошибка загрузки данных</h2>
        <p className="text-muted-foreground">Не удалось получить данные с сервера. Пожалуйста, попробуйте обновить страницу или нажать кнопку ниже.</p>
        <Button onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/products'] })}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Повторить попытку
        </Button>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4" data-testid="dashboard-page">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold">Дашборд</h1>
        <Button size="sm" onClick={handleRefresh} disabled={isLoading} data-testid="button-refresh">
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Обновить
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card data-testid="card-stat-products">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Товары</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalProducts}</div>
            <p className="text-xs text-muted-foreground">категорий в репозитории</p>
          </CardContent>
        </Card>

        <Card data-testid="card-stat-variants">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Варианты</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalVariants}</div>
            <p className="text-xs text-muted-foreground">артикулов всего</p>
          </CardContent>
        </Card>

        <Card data-testid="card-stat-price">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Средняя цена</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{averagePrice.toLocaleString('ru-RU')} ₽</div>
            <p className="text-xs text-muted-foreground">базовая стоимость</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-lg">Список товаров</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {products?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>Товары не найдены</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={handleRefresh}>
                  Попробовать обновить
                </Button>
              </div>
            ) : products?.map((product) => {
              const variants = (product.variants || []) as ProductVariant[];
              const minPrice = variants.length > 0 ? Math.min(...variants.map(v => v.price)) : 0;
              return (
                <div key={product.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm truncate">{product.name}</p>
                    <p className="text-xs text-muted-foreground">{variants.length} вариант(ов)</p>
                  </div>
                  <div className="text-right ml-4">
                    <p className="font-semibold text-sm">
                      {minPrice.toLocaleString('ru-RU')} ₽
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
