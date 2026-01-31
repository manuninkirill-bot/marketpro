import { useState, useRef, useMemo } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { LogOut, Package, Image, Plus, Trash2, Save, X, Upload, ChevronDown, ChevronUp, GripVertical, ArrowUp, ArrowDown, Cloud, RefreshCw, Database, Users, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAdminAuth } from '@/lib/admin-auth';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import type { Product, ProductVariant } from '@shared/schema';
import { brands } from '@shared/schema';
import banner1 from '@/assets/banner1.png';
import banner2 from '@/assets/banner2.png';
import banner3 from '@/assets/banner3.png';

const CATEGORIES = ['Рюкзаки', 'Сумки', 'Ремни', 'Разгрузки', 'Подсумки', 'Аксессуары'] as const;
const defaultBannerImages = [banner1, banner2, banner3];

type AdminTab = 'products' | 'banners' | 'add-product' | 'ozon' | 'moysklad' | 'logo' | 'users' | 'sku-mapping';

export default function Admin() {
  const { isAdmin, isSuperAdmin, currentUser, logout } = useAdminAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>('products');

  if (!isAdmin) {
    navigate('/admin-login');
    return null;
  }

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background" data-testid="admin-page">
      <header className="border-b border-border p-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Админ-панель</h1>
        <Button variant="outline" size="sm" onClick={handleLogout} data-testid="button-admin-logout">
          <LogOut className="w-4 h-4 mr-2" />
          Выйти
        </Button>
      </header>

      <div className="p-4 space-y-4">
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={activeTab === 'products' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('products')}
            data-testid="button-tab-products"
          >
            <Package className="w-4 h-4 mr-2" />
            Объявления
          </Button>
          <Button
            variant={activeTab === 'banners' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('banners')}
            data-testid="button-tab-banners"
          >
            <Image className="w-4 h-4 mr-2" />
            Баннеры
          </Button>
          <Button
            variant={activeTab === 'add-product' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('add-product')}
            data-testid="button-tab-add-product"
          >
            <Plus className="w-4 h-4 mr-2" />
            Новое объявление
          </Button>
          <Button
            variant={activeTab === 'ozon' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('ozon')}
            data-testid="button-tab-ozon"
          >
            <Cloud className="w-4 h-4 mr-2" />
            Ozon
          </Button>
          <Button
            variant={activeTab === 'moysklad' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('moysklad')}
            data-testid="button-tab-moysklad"
          >
            <Database className="w-4 h-4 mr-2" />
            МойСклад
          </Button>
          <Button
            variant={activeTab === 'logo' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('logo')}
            data-testid="button-tab-logo"
          >
            <Image className="w-4 h-4 mr-2" />
            Лого
          </Button>
          {isSuperAdmin && (
            <Button
              variant={activeTab === 'users' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('users')}
              data-testid="button-tab-users"
            >
              <Users className="w-4 h-4 mr-2" />
              Админы
            </Button>
          )}
          {isSuperAdmin && (
            <Button
              variant={activeTab === 'sku-mapping' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('sku-mapping')}
              data-testid="button-tab-sku-mapping"
            >
              <Link2 className="w-4 h-4 mr-2" />
              SKU Связи
            </Button>
          )}
        </div>

        {activeTab === 'products' && <ProductsManager />}
        {activeTab === 'ozon' && <OzonManager />}
        {activeTab === 'moysklad' && <MoySkladManager />}
        {activeTab === 'banners' && <BannersManager />}
        {activeTab === 'logo' && <LogoManager />}
        {activeTab === 'users' && isSuperAdmin && <AdminUsersManager />}
        {activeTab === 'sku-mapping' && isSuperAdmin && <SkuMappingManager />}
        {activeTab === 'add-product' && <AddProduct onSuccess={() => setActiveTab('products')} />}
      </div>
    </div>
  );
}

function ProductsManager() {
  const { toast } = useToast();
  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });
  const { data: stockData } = useQuery<Record<string, number>>({
    queryKey: ['/api/stock'],
  });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editData, setEditData] = useState<{ [key: string]: Product }>({});

  const updateMutation = useMutation({
    mutationFn: async (product: Product) => {
      return apiRequest('PATCH', `/api/admin/products/${product.id}`, product);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/products'] });
      toast({ title: 'Сохранено', description: 'Объявление обновлено' });
    },
    onError: () => {
      toast({ title: 'Ошибка', description: 'Не удалось сохранить', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (productId: string) => {
      return apiRequest('DELETE', `/api/admin/products/${productId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/products'] });
      toast({ title: 'Удалено', description: 'Объявление удалено' });
    },
  });

  const toggleExpand = (product: Product) => {
    if (expandedId === product.id) {
      setExpandedId(null);
    } else {
      setExpandedId(product.id);
      if (!editData[product.id]) {
        setEditData({ ...editData, [product.id]: { ...product } });
      }
    }
  };

  const updateField = (productId: string, field: keyof Product, value: any) => {
    setEditData({
      ...editData,
      [productId]: { ...editData[productId], [field]: value }
    });
  };

  const updateVariantField = (productId: string, variantIndex: number, field: keyof ProductVariant, value: any) => {
    const product = editData[productId];
    const variants = [...(product.variants as ProductVariant[])];
    variants[variantIndex] = { ...variants[variantIndex], [field]: value };
    setEditData({ ...editData, [productId]: { ...product, variants } });
  };

  const updateVariantImages = (productId: string, variantIndex: number, images: string[]) => {
    const product = editData[productId];
    const variants = [...(product.variants as ProductVariant[])];
    variants[variantIndex] = { ...variants[variantIndex], images };
    setEditData({ ...editData, [productId]: { ...product, variants } });
  };

  const moveImage = (productId: string, variantIndex: number, imgIndex: number, direction: 'up' | 'down') => {
    const product = editData[productId];
    const variants = [...(product.variants as ProductVariant[])];
    const images = [...(variants[variantIndex].images || [])];
    const newIndex = direction === 'up' ? imgIndex - 1 : imgIndex + 1;
    if (newIndex < 0 || newIndex >= images.length) return;
    [images[imgIndex], images[newIndex]] = [images[newIndex], images[imgIndex]];
    variants[variantIndex] = { ...variants[variantIndex], images };
    setEditData({ ...editData, [productId]: { ...product, variants } });
  };

  const addVariantToProduct = (productId: string) => {
    const product = editData[productId];
    const variants = [...(product.variants as ProductVariant[])];
    const newVariant: ProductVariant = {
      id: `v${Date.now()}`,
      sku: '',
      price: 0,
      color: '',
      images: [],
    };
    variants.push(newVariant);
    setEditData({ ...editData, [productId]: { ...product, variants } });
  };

  const removeVariantFromProduct = (productId: string, variantIndex: number) => {
    const product = editData[productId];
    const variants = [...(product.variants as ProductVariant[])];
    if (variants.length <= 1) {
      toast({ title: 'Ошибка', description: 'Нужен хотя бы один вариант', variant: 'destructive' });
      return;
    }
    variants.splice(variantIndex, 1);
    setEditData({ ...editData, [productId]: { ...product, variants } });
  };

  const handleSave = (productId: string) => {
    const product = editData[productId];
    if (product) {
      updateMutation.mutate(product);
    }
  };

  if (isLoading) {
    return <p className="text-muted-foreground">Загрузка...</p>;
  }

  return (
    <div className="space-y-3" data-testid="products-list">
      {products?.map((product) => {
        const isExpanded = expandedId === product.id;
        const currentData = editData[product.id] || product;
        const variants = currentData.variants as ProductVariant[];

        const totalStock = variants.reduce((sum, v) => {
          const stock = stockData?.[v.sku] || 0;
          return sum + stock;
        }, 0);
        const hasStockData = variants.some(v => stockData?.[v.sku] !== undefined);

        return (
          <Card key={product.id} className="border-primary/30 overflow-hidden">
            <div 
              className="p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-muted/50"
              onClick={() => toggleExpand(product)}
            >
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{product.name}</p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{variants.length} вариантов</span>
                  {hasStockData && (
                    <span className={`font-medium ${
                      totalStock <= 0 ? 'text-red-500' : 
                      totalStock < 10 ? 'text-orange-500' : 'text-green-600'
                    }`}>
                      • Остаток: {totalStock} шт
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </div>
            </div>

            {isExpanded && (
              <CardContent className="pt-0 pb-4 px-4 border-t space-y-4">
                <div>
                  <label className="text-sm font-medium block mb-1">Название</label>
                  <Input 
                    value={currentData.name} 
                    onChange={(e) => updateField(product.id, 'name', e.target.value)} 
                    data-testid={`input-name-${product.id}`}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Категория</label>
                  <Select 
                    value={currentData.category || ''} 
                    onValueChange={(value) => updateField(product.id, 'category', value)}
                  >
                    <SelectTrigger data-testid={`select-category-${product.id}`}>
                      <SelectValue placeholder="Выберите категорию" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Бренд</label>
                  <Select 
                    value={currentData.brand || 'Другие'} 
                    onValueChange={(value) => updateField(product.id, 'brand', value)}
                  >
                    <SelectTrigger data-testid={`select-brand-${product.id}`}>
                      <SelectValue placeholder="Выберите бренд" />
                    </SelectTrigger>
                    <SelectContent>
                      {brands.map((br) => (
                        <SelectItem key={br} value={br}>{br}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Описание</label>
                  <Textarea 
                    value={currentData.description || ''} 
                    onChange={(e) => updateField(product.id, 'description', e.target.value)}
                    rows={8}
                    className="resize-y min-h-[150px]"
                    data-testid={`input-description-${product.id}`}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium">Варианты ({variants.length})</label>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm" 
                      onClick={() => addVariantToProduct(product.id)}
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Добавить вариант
                    </Button>
                  </div>
                  <div className="space-y-4">
                    {variants.map((variant, vIndex) => (
                      <div key={variant.id} className="border rounded-lg p-3 space-y-3 bg-muted/30">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium">Вариант {vIndex + 1}</span>
                          {variants.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => removeVariantFromProduct(product.id, vIndex)}
                            >
                              <Trash2 className="w-4 h-4 mr-1" />
                              Удалить
                            </Button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs text-muted-foreground">Цвет</label>
                            <Input
                              value={variant.color || ''}
                              onChange={(e) => updateVariantField(product.id, vIndex, 'color', e.target.value)}
                              className="mt-1"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground">Цена</label>
                            <Input
                              type="number"
                              value={variant.price === 0 ? '' : variant.price}
                              placeholder="Введите цену"
                              onChange={(e) => updateVariantField(product.id, vIndex, 'price', e.target.value === '' ? 0 : Number(e.target.value))}
                              className="mt-1"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-xs text-muted-foreground">SKU</label>
                          <Input
                            value={variant.sku}
                            onChange={(e) => updateVariantField(product.id, vIndex, 'sku', e.target.value)}
                            className="mt-1"
                          />
                          {variant.sku && stockData && stockData[variant.sku] !== undefined && (
                            <div className={`mt-1 text-xs font-medium ${
                              stockData[variant.sku] <= 0 ? 'text-red-500' : 
                              stockData[variant.sku] < 5 ? 'text-orange-500' : 'text-green-600'
                            }`}>
                              Остаток: {stockData[variant.sku]} шт
                            </div>
                          )}
                          {variant.sku && stockData && stockData[variant.sku] === undefined && (
                            <div className="mt-1 text-xs text-muted-foreground">
                              Остаток: нет связи
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="text-xs text-muted-foreground block mb-2">
                            Все фото ({variant.images?.length || 0})
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {variant.images?.map((img, imgIndex) => (
                              <div key={imgIndex} className="relative group aspect-square border rounded overflow-hidden">
                                <img 
                                  src={img} 
                                  alt="" 
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const newImages = variant.images?.filter((_, i) => i !== imgIndex) || [];
                                      updateVariantImages(product.id, vIndex, newImages);
                                    }}
                                    className="absolute top-1 right-1 bg-destructive text-white rounded-full p-1.5 hover:bg-destructive/80"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                  <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() => moveImage(product.id, vIndex, imgIndex, 'up')}
                                      disabled={imgIndex === 0}
                                      className="bg-white/90 text-black rounded p-1.5 disabled:opacity-30"
                                    >
                                      <ArrowUp className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => moveImage(product.id, vIndex, imgIndex, 'down')}
                                      disabled={imgIndex === (variant.images?.length || 0) - 1}
                                      className="bg-white/90 text-black rounded p-1.5 disabled:opacity-30"
                                    >
                                      <ArrowDown className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                                <span className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-xs text-center py-0.5">
                                  {imgIndex + 1}
                                </span>
                              </div>
                            ))}
                          </div>
                          <VariantPhotoUploader
                            productId={product.id}
                            variantIndex={vIndex}
                            onUpload={(url) => {
                              const newImages = [...(variant.images || []), url];
                              updateVariantImages(product.id, vIndex, newImages);
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button 
                    onClick={() => handleSave(product.id)} 
                    disabled={updateMutation.isPending}
                    data-testid={`button-save-${product.id}`}
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {updateMutation.isPending ? 'Сохранение...' : 'Сохранить'}
                  </Button>
                  <Button 
                    variant="destructive"
                    onClick={() => {
                      if (confirm('Удалить это объявление?')) {
                        deleteMutation.mutate(product.id);
                      }
                    }}
                    data-testid={`button-delete-${product.id}`}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Удалить
                  </Button>
                </div>
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function VariantPhotoUploader({ 
  productId, 
  variantIndex, 
  onUpload 
}: { 
  productId: string; 
  variantIndex: number; 
  onUpload: (url: string) => void;
}) {
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (file: File) => {
    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        onUpload(data.url);
        toast({ title: 'Загружено' });
      } else {
        toast({ title: 'Ошибка', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Ошибка', variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mt-2">
      <label className="flex items-center justify-center gap-2 p-2 border-2 border-dashed border-primary/30 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
        {uploading ? (
          <span className="text-sm text-muted-foreground">Загрузка...</span>
        ) : (
          <>
            <Upload className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Добавить фото</span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUpload(file);
          }}
          data-testid={`input-upload-photo-${productId}-${variantIndex}`}
        />
      </label>
    </div>
  );
}

function BannersManager() {
  const { toast } = useToast();
  const [uploading, setUploading] = useState<number | null>(null);
  
  const { data: banners, refetch } = useQuery<string[]>({
    queryKey: ['/api/banners'],
  });

  const hasCustomBanners = banners && banners.length > 0;
  const displayBanners = hasCustomBanners ? banners : defaultBannerImages;

  const handleUpload = async (index: number, file: File) => {
    setUploading(index);
    const formData = new FormData();
    formData.append('banner', file);
    formData.append('index', String(index));

    try {
      const res = await fetch('/api/admin/banners', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        toast({ title: 'Успешно', description: `Баннер ${index + 1} загружен` });
        refetch();
        queryClient.invalidateQueries({ queryKey: ['/api/banners'] });
      }
    } catch {
      toast({ title: 'Ошибка', description: 'Не удалось загрузить баннер', variant: 'destructive' });
    } finally {
      setUploading(null);
    }
  };

  const handleDelete = async (index: number) => {
    try {
      const res = await fetch(`/api/admin/banners/${index}`, { method: 'DELETE' });
      if (res.ok) {
        toast({ title: 'Удалено', description: `Баннер удалён` });
        refetch();
        queryClient.invalidateQueries({ queryKey: ['/api/banners'] });
      }
    } catch {
      toast({ title: 'Ошибка', description: 'Не удалось удалить баннер', variant: 'destructive' });
    }
  };

  const moveBanner = async (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= displayBanners.length) return;
    
    const newBanners = [...displayBanners];
    [newBanners[index], newBanners[newIndex]] = [newBanners[newIndex], newBanners[index]];
    
    try {
      const res = await fetch('/api/admin/banners/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ banners: newBanners, saveDefaults: !hasCustomBanners }),
      });
      if (res.ok) {
        toast({ title: 'Порядок изменён' });
        refetch();
        queryClient.invalidateQueries({ queryKey: ['/api/banners'] });
      }
    } catch {
      toast({ title: 'Ошибка', description: 'Не удалось изменить порядок', variant: 'destructive' });
    }
  };

  const allSlots = Array.from({ length: 10 }, (_, i) => i);

  return (
    <div className="space-y-4" data-testid="banners-manager">
      <div className="space-y-1">
        <p className="text-sm font-medium">Баннеры ({displayBanners.length}/10)</p>
        <p className="text-xs text-muted-foreground">Рекомендуемый размер: 1200x600px. Нажмите на баннер для управления.</p>
      </div>
      
      <div className="grid grid-cols-2 gap-3">
        {allSlots.map((index) => {
          const banner = displayBanners[index];
          const hasBanner = index < displayBanners.length && banner;
          
          return (
            <div key={index} className={`relative aspect-[2/1] rounded-lg overflow-hidden border-2 ${hasBanner ? 'border-primary/40' : 'border-dashed border-muted-foreground/30'}`}>
              {hasBanner ? (
                <div className="w-full h-full group">
                  <img src={banner} alt={`Баннер ${index + 1}`} className="w-full h-full object-cover" />
                  <span className="absolute top-1 left-1 bg-black/70 text-white text-xs px-2 py-0.5 rounded">
                    {index + 1}
                  </span>
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                    <button
                      onClick={() => moveBanner(index, 'up')}
                      disabled={index === 0}
                      className="bg-white/90 text-black rounded p-1.5 disabled:opacity-30"
                      data-testid={`button-banner-up-${index}`}
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => moveBanner(index, 'down')}
                      disabled={index === displayBanners.length - 1}
                      className="bg-white/90 text-black rounded p-1.5 disabled:opacity-30"
                      data-testid={`button-banner-down-${index}`}
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <label className="bg-primary text-white rounded p-1.5 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUpload(index, file);
                        }}
                      />
                    </label>
                    {hasCustomBanners && (
                      <button
                        onClick={() => handleDelete(index)}
                        className="bg-destructive text-white rounded p-1.5"
                        data-testid={`button-banner-delete-${index}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors">
                  {uploading === index ? (
                    <span className="text-sm text-muted-foreground">Загрузка...</span>
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                      <span className="text-xs text-muted-foreground">Слот {index + 1}</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleUpload(index, file);
                    }}
                    data-testid={`input-banner-${index + 1}`}
                  />
                </label>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface NewVariant {
  id: string;
  color: string;
  price: string;
  sku: string;
  images: (string | null)[];
}

function AddProduct({ onSuccess }: { onSuccess: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('Другие');
  const [variants, setVariants] = useState<NewVariant[]>([
    { id: '1', color: '', price: '', sku: '', images: Array(10).fill(null) }
  ]);
  const [uploading, setUploading] = useState<{ variantId: string; index: number } | null>(null);

  const { data: stockData } = useQuery<Record<string, number>>({
    queryKey: ['/api/stock'],
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest('POST', '/api/admin/products', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/products'] });
      toast({ title: 'Создано', description: 'Объявление добавлено' });
      setName('');
      setDescription('');
      setCategory('');
      setBrand('Другие');
      setVariants([{ id: '1', color: '', price: '', sku: '', images: Array(10).fill(null) }]);
      onSuccess();
    },
    onError: () => {
      toast({ title: 'Ошибка', description: 'Не удалось создать объявление', variant: 'destructive' });
    },
  });

  const addVariant = () => {
    const newId = String(Date.now());
    setVariants([...variants, { id: newId, color: '', price: '', sku: '', images: Array(10).fill(null) }]);
  };

  const removeVariant = (variantId: string) => {
    if (variants.length <= 1) return;
    setVariants(variants.filter(v => v.id !== variantId));
  };

  const updateVariant = (variantId: string, field: keyof NewVariant, value: any) => {
    setVariants(variants.map(v => v.id === variantId ? { ...v, [field]: value } : v));
  };

  const handleFileUpload = async (variantId: string, index: number, file: File) => {
    setUploading({ variantId, index });
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        setVariants(variants.map(v => {
          if (v.id !== variantId) return v;
          const newImages = [...v.images];
          newImages[index] = data.url;
          return { ...v, images: newImages };
        }));
        toast({ title: 'Загружено' });
      } else {
        toast({ title: 'Ошибка', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Ошибка', variant: 'destructive' });
    } finally {
      setUploading(null);
    }
  };

  const removeImage = (variantId: string, index: number) => {
    setVariants(variants.map(v => {
      if (v.id !== variantId) return v;
      const newImages = [...v.images];
      newImages[index] = null;
      return { ...v, images: newImages };
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const validVariants = variants.filter(v => v.sku && v.price);
    if (!name || validVariants.length === 0) {
      toast({ title: 'Ошибка', description: 'Заполните название и хотя бы один вариант с ценой и артикулом', variant: 'destructive' });
      return;
    }

    createMutation.mutate({
      name,
      description,
      category,
      brand,
      variants: validVariants.map(v => ({
        color: v.color,
        price: Number(v.price),
        sku: v.sku,
        images: v.images.filter((url): url is string => url !== null),
      })),
    });
  };

  return (
    <Card data-testid="add-product-form">
      <CardHeader>
        <CardTitle className="text-lg">Новое объявление</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium">Название *</label>
            <Input 
              value={name} 
              onChange={(e) => setName(e.target.value)}
              placeholder="Название товара"
              data-testid="input-new-name"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Категория</label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger data-testid="select-new-category">
                <SelectValue placeholder="Выберите категорию" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm font-medium">Бренд</label>
            <Select value={brand} onValueChange={setBrand}>
              <SelectTrigger data-testid="select-new-brand">
                <SelectValue placeholder="Выберите бренд" />
              </SelectTrigger>
              <SelectContent>
                {brands.map((br) => (
                  <SelectItem key={br} value={br}>{br}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm font-medium">Описание</label>
            <Textarea 
              value={description} 
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="resize-y"
              placeholder="Подробное описание товара..."
              data-testid="input-new-description"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Варианты ({variants.length})</label>
              <Button type="button" variant="outline" size="sm" onClick={addVariant}>
                <Plus className="w-4 h-4 mr-1" />
                Добавить вариант
              </Button>
            </div>

            {variants.map((variant, vIndex) => (
              <div key={variant.id} className="border rounded-lg p-3 space-y-3 bg-muted/30">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Вариант {vIndex + 1}</span>
                  {variants.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeVariant(variant.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="text-xs text-muted-foreground">Цвет</label>
                    <Input
                      value={variant.color}
                      onChange={(e) => updateVariant(variant.id, 'color', e.target.value)}
                      placeholder="Black"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Цена *</label>
                    <Input
                      type="number"
                      value={variant.price}
                      onChange={(e) => updateVariant(variant.id, 'price', e.target.value)}
                      placeholder="3000"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Артикул *</label>
                    <Input
                      value={variant.sku}
                      onChange={(e) => updateVariant(variant.id, 'sku', e.target.value)}
                      placeholder="SKU-001"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Остаток</label>
                    <div className="mt-1 h-9 px-3 flex items-center border rounded-md bg-muted/50">
                      {variant.sku && stockData ? (
                        <span className={stockData[variant.sku] > 0 ? 'text-green-600 font-medium' : 'text-red-500'}>
                          {stockData[variant.sku] ?? 0} шт
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-muted-foreground block mb-2">
                    Фото ({variant.images.filter(u => u !== null).length}/10)
                  </label>
                  <div className="grid grid-cols-5 gap-1">
                    {variant.images.map((url, imgIndex) => (
                      <div key={imgIndex} className="relative aspect-square border border-dashed border-primary/30 rounded overflow-hidden bg-muted/30">
                        {url ? (
                          <div className="relative w-full h-full group">
                            <img src={url} alt="" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => removeImage(variant.id, imgIndex)}
                              className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4 text-white" />
                            </button>
                          </div>
                        ) : (
                          <label className="w-full h-full flex items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors">
                            {uploading?.variantId === variant.id && uploading?.index === imgIndex ? (
                              <span className="text-[10px] text-muted-foreground">...</span>
                            ) : (
                              <Upload className="w-4 h-4 text-muted-foreground" />
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={uploading !== null}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleFileUpload(variant.id, imgIndex, file);
                              }}
                            />
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Button type="submit" className="w-full" disabled={createMutation.isPending} data-testid="button-create-product">
            <Plus className="w-4 h-4 mr-2" />
            {createMutation.isPending ? 'Создание...' : 'Создать объявление'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function OzonManager() {
  const { toast } = useToast();
  const [isImporting, setIsImporting] = useState(false);

  const { data: status, isLoading: statusLoading, refetch: refetchStatus } = useQuery<{ connected: boolean; message: string }>({
    queryKey: ['/api/admin/ozon/status'],
  });

  const handleImport = async () => {
    setIsImporting(true);
    try {
      const response = await apiRequest('POST', '/api/admin/ozon/import');
      const data = await response.json();
      
      if (data.success) {
        toast({
          title: 'Импорт завершён',
          description: `Импортировано товаров: ${data.imported}`,
        });
        queryClient.invalidateQueries({ queryKey: ['/api/products'] });
      } else {
        throw new Error(data.error || 'Ошибка импорта');
      }
    } catch (error) {
      toast({
        title: 'Ошибка',
        description: error instanceof Error ? error.message : 'Не удалось импортировать товары',
        variant: 'destructive',
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Card data-testid="ozon-manager">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Cloud className="w-5 h-5" />
          Интеграция с Ozon Seller
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Статус подключения</p>
              <p className="text-sm text-muted-foreground">
                {statusLoading ? 'Проверка...' : status?.message || 'Неизвестно'}
              </p>
            </div>
            <div className={`w-3 h-3 rounded-full ${status?.connected ? 'bg-green-500' : 'bg-red-500'}`} />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Импорт загрузит все товары из вашего магазина Ozon в каталог приложения.
          </p>
          
          <div className="flex gap-2">
            <Button
              onClick={handleImport}
              disabled={isImporting || !status?.connected}
              data-testid="button-ozon-import"
            >
              {isImporting ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Импорт...
                </>
              ) : (
                <>
                  <Cloud className="w-4 h-4 mr-2" />
                  Импортировать товары
                </>
              )}
            </Button>
            
            <Button
              variant="outline"
              onClick={() => refetchStatus()}
              data-testid="button-ozon-check"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Проверить
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface StockItem {
  sku: string;
  name: string;
  stock: number;
}

function MoySkladManager() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showStock, setShowStock] = useState(false);
  
  const { data: status, isLoading: statusLoading, refetch: refetchStatus } = useQuery<{ connected: boolean; message: string; orgName?: string }>({
    queryKey: ['/api/admin/moysklad/status'],
  });

  const { data: stockData, isLoading: stockLoading, refetch: refetchStock } = useQuery<{ success: boolean; items: StockItem[]; count: number }>({
    queryKey: ['/api/admin/moysklad/stock'],
    enabled: showStock,
  });

  const filteredStock = stockData?.items?.filter(item => 
    item.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  return (
    <Card data-testid="moysklad-manager">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="w-5 h-5" />
          Интеграция с МойСклад
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Статус подключения</p>
              <p className="text-sm text-muted-foreground">
                {statusLoading ? 'Проверка...' : status?.message || 'Неизвестно'}
              </p>
            </div>
            <div className={`w-3 h-3 rounded-full ${status?.connected ? 'bg-green-500' : 'bg-red-500'}`} />
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => refetchStatus()}
            data-testid="button-moysklad-check"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Проверить
          </Button>
          <Button
            variant={showStock ? 'default' : 'outline'}
            onClick={() => {
              setShowStock(true);
              refetchStock();
            }}
            disabled={!status?.connected}
            data-testid="button-moysklad-stock"
          >
            <Package className="w-4 h-4 mr-2" />
            {stockLoading ? 'Загрузка...' : 'Остатки'}
          </Button>
        </div>

        {showStock && stockData && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-medium">Остатки товаров ({stockData.count})</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => refetchStock()}
                data-testid="button-refresh-stock"
              >
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
            
            <Input
              placeholder="Поиск по артикулу или названию..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="input-stock-search"
            />

            <div className="max-h-96 overflow-y-auto border rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="text-left p-2 font-medium">Артикул</th>
                    <th className="text-left p-2 font-medium">Название</th>
                    <th className="text-right p-2 font-medium">Остаток</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStock.map((item, index) => (
                    <tr key={index} className="border-t hover:bg-muted/50">
                      <td className="p-2 font-mono text-xs">{item.sku}</td>
                      <td className="p-2 truncate max-w-[200px]" title={item.name}>{item.name}</td>
                      <td className={`p-2 text-right font-medium ${item.stock <= 0 ? 'text-red-500' : item.stock < 5 ? 'text-orange-500' : 'text-green-600'}`}>
                        {item.stock}
                      </td>
                    </tr>
                  ))}
                  {filteredStock.length === 0 && (
                    <tr>
                      <td colSpan={3} className="p-4 text-center text-muted-foreground">
                        {stockLoading ? 'Загрузка остатков...' : 'Нет данных'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LogoManager() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  
  const { data: logoData, refetch } = useQuery<{ url: string | null }>({
    queryKey: ['/api/logo'],
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploading(true);
    const formData = new FormData();
    formData.append('logo', file);
    
    try {
      const response = await fetch('/api/admin/logo', {
        method: 'POST',
        body: formData,
      });
      
      if (response.ok) {
        toast({ title: 'Лого обновлено' });
        refetch();
        queryClient.invalidateQueries({ queryKey: ['/api/logo'] });
      } else {
        toast({ title: 'Ошибка загрузки', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Ошибка загрузки', variant: 'destructive' });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleReset = async () => {
    try {
      const response = await fetch('/api/admin/logo', { method: 'DELETE' });
      if (response.ok) {
        toast({ title: 'Лого сброшено на стандартное' });
        refetch();
        queryClient.invalidateQueries({ queryKey: ['/api/logo'] });
      }
    } catch {
      toast({ title: 'Ошибка сброса', variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Image className="w-5 h-5" />
          Логотип магазина
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col items-center gap-4 p-6 border-2 border-dashed rounded-lg">
          <div className="bg-muted p-4 rounded-lg">
            {logoData?.url ? (
              <img 
                src={logoData.url} 
                alt="Текущий логотип" 
                className="h-20 w-auto object-contain"
                data-testid="img-current-logo"
              />
            ) : (
              <div className="h-20 flex items-center justify-center text-muted-foreground">
                Стандартный логотип
              </div>
            )}
          </div>
          
          <p className="text-sm text-muted-foreground text-center">
            {logoData?.url ? 'Загружено пользовательское лого' : 'Используется стандартный логотип'}
          </p>
        </div>

        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
            data-testid="input-logo-upload"
          />
          <Button 
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex-1"
            data-testid="button-upload-logo"
          >
            <Upload className="w-4 h-4 mr-2" />
            {uploading ? 'Загрузка...' : 'Загрузить новое лого'}
          </Button>
          
          {logoData?.url && (
            <Button 
              variant="outline" 
              onClick={handleReset}
              data-testid="button-reset-logo"
            >
              <X className="w-4 h-4 mr-2" />
              Сбросить
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Рекомендуемый размер: 200x80 пикселей. Поддерживаются PNG, JPG, SVG.
        </p>
      </CardContent>
    </Card>
  );
}

function AdminUsersManager() {
  const { toast } = useToast();
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  
  const { data: users, refetch } = useQuery<Array<{ username: string }>>({
    queryKey: ['/api/admin/users'],
  });

  const addUserMutation = useMutation({
    mutationFn: async ({ username, password }: { username: string; password: string }) => {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to add user');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Админ добавлен' });
      setNewUsername('');
      setNewPassword('');
      refetch();
    },
    onError: (error: Error) => {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (username: string) => {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(username)}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete user');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Админ удалён' });
      refetch();
    },
    onError: () => {
      toast({ title: 'Ошибка удаления', variant: 'destructive' });
    },
  });

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (newUsername && newPassword) {
      addUserMutation.mutate({ username: newUsername, password: newPassword });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" />
          Управление админами
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="p-4 bg-muted rounded-lg">
          <p className="text-sm font-medium mb-2">Главный админ</p>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm bg-background px-2 py-1 rounded">superadmin</span>
            <span className="text-xs text-muted-foreground">(нельзя удалить)</span>
          </div>
        </div>

        <div>
          <p className="text-sm font-medium mb-3">Под-админы ({users?.length || 0}/5)</p>
          
          {users && users.length > 0 ? (
            <div className="space-y-2 mb-4">
              {users.map((user) => (
                <div key={user.username} className="flex items-center justify-between p-3 border rounded-lg">
                  <span className="font-mono text-sm">{user.username}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteUserMutation.mutate(user.username)}
                    disabled={deleteUserMutation.isPending}
                    data-testid={`button-delete-user-${user.username}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground mb-4">Нет под-админов</p>
          )}

          {(!users || users.length < 5) && (
            <form onSubmit={handleAddUser} className="space-y-3 p-4 border-2 border-dashed rounded-lg">
              <p className="text-sm font-medium">Добавить нового админа</p>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Логин"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  data-testid="input-new-admin-username"
                />
                <Input
                  type="password"
                  placeholder="Пароль"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  data-testid="input-new-admin-password"
                />
              </div>
              <Button
                type="submit"
                disabled={!newUsername || !newPassword || addUserMutation.isPending}
                className="w-full"
                data-testid="button-add-admin"
              >
                <Plus className="w-4 h-4 mr-2" />
                {addUserMutation.isPending ? 'Добавление...' : 'Добавить админа'}
              </Button>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function SkuMappingManager() {
  const { toast } = useToast();
  const [newOzonSku, setNewOzonSku] = useState('');
  const [newMoyskladSku, setNewMoyskladSku] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  
  const { data: mapping, refetch } = useQuery<Record<string, string>>({
    queryKey: ['/api/admin/sku-mapping'],
  });

  const { data: products } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  const { data: stockData, isLoading: isLoadingStock } = useQuery<{ success: boolean; items: Array<{ sku: string; name: string; stock: number }> }>({
    queryKey: ['/api/admin/moysklad/stock'],
  });

  const addMappingMutation = useMutation({
    mutationFn: async ({ ozonSku, moyskladSku }: { ozonSku: string; moyskladSku: string }) => {
      const response = await fetch('/api/admin/sku-mapping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ozonSku, moyskladSku }),
      });
      if (!response.ok) throw new Error('Failed to add mapping');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Связь добавлена' });
      setNewOzonSku('');
      setNewMoyskladSku('');
      refetch();
    },
  });

  const deleteMappingMutation = useMutation({
    mutationFn: async (ozonSku: string) => {
      const response = await fetch(`/api/admin/sku-mapping/${encodeURIComponent(ozonSku)}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Связь удалена' });
      refetch();
    },
  });

  // Get all unique Ozon SKUs from products
  const allOzonSkus = useMemo(() => {
    if (!products) return [];
    const skus = new Set<string>();
    products.forEach(p => {
      p.variants?.forEach(v => skus.add(v.sku));
    });
    return Array.from(skus);
  }, [products]);

  // Get MoySklad SKUs
  const moyskladSkus = useMemo(() => {
    return stockData?.items || [];
  }, [stockData]);

  const unmappedOzonSkus = useMemo(() => {
    if (!mapping) return allOzonSkus;
    return allOzonSkus.filter(sku => !mapping[sku]);
  }, [allOzonSkus, mapping]);

  const mappingEntries = useMemo(() => {
    if (!mapping) return [];
    return Object.entries(mapping).filter(([ozon, moy]) => 
      searchQuery === '' || 
      ozon.includes(searchQuery) || 
      moy.includes(searchQuery)
    );
  }, [mapping, searchQuery]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2 className="w-5 h-5" />
          Связи SKU (Ozon → МойСклад)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-lg">
          <div>
            <p className="text-sm font-medium">SKU в товарах (Ozon)</p>
            <p className="text-2xl font-bold">{allOzonSkus.length}</p>
          </div>
          <div>
            <p className="text-sm font-medium">Связано</p>
            <p className="text-2xl font-bold text-green-600">{Object.keys(mapping || {}).length}</p>
          </div>
        </div>

        {unmappedOzonSkus.length > 0 && (
          <div className="p-4 border border-orange-200 bg-orange-50 rounded-lg">
            <p className="text-sm font-medium text-orange-800 mb-2">
              Не связано: {unmappedOzonSkus.length} артикулов
            </p>
            <p className="text-xs text-orange-600">
              Товары с этими артикулами не будут отображаться покупателям
            </p>
          </div>
        )}

        <div className="space-y-3 p-4 border-2 border-dashed rounded-lg">
          <p className="text-sm font-medium">Добавить связь</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground">SKU Ozon</label>
              <select
                value={newOzonSku}
                onChange={(e) => setNewOzonSku(e.target.value)}
                className="w-full h-9 px-3 border rounded-md text-sm bg-background"
                data-testid="select-ozon-sku"
              >
                <option value="">Выберите...</option>
                {unmappedOzonSkus.slice(0, 100).map(sku => (
                  <option key={sku} value={sku}>{sku}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Артикул МойСклад ({moyskladSkus.length} шт.)</label>
              <select
                value={newMoyskladSku}
                onChange={(e) => setNewMoyskladSku(e.target.value)}
                className="w-full h-9 px-3 border rounded-md text-sm bg-background"
                data-testid="select-moysklad-sku"
                disabled={isLoadingStock}
              >
                <option value="">{isLoadingStock ? 'Загрузка...' : 'Выберите...'}</option>
                {moyskladSkus.map(item => (
                  <option key={item.sku} value={item.sku}>
                    {item.sku} - {item.name?.slice(0, 30)}... ({item.stock})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button
            onClick={() => addMappingMutation.mutate({ ozonSku: newOzonSku, moyskladSku: newMoyskladSku })}
            disabled={!newOzonSku || !newMoyskladSku || addMappingMutation.isPending}
            className="w-full"
            data-testid="button-add-mapping"
          >
            <Plus className="w-4 h-4 mr-2" />
            Добавить связь
          </Button>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium">Текущие связи</p>
            <Input
              placeholder="Поиск..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-40 h-8"
              data-testid="input-mapping-search"
            />
          </div>
          
          {mappingEntries.length > 0 ? (
            <div className="max-h-64 overflow-y-auto border rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="text-left p-2 font-medium">SKU Ozon</th>
                    <th className="text-left p-2 font-medium">Артикул МойСклад</th>
                    <th className="text-right p-2 font-medium">Остаток</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {mappingEntries.map(([ozon, moy]) => {
                    const stockItem = moyskladSkus.find(item => item.sku === moy);
                    return (
                      <tr key={ozon} className="border-t hover:bg-muted/50">
                        <td className="p-2 font-mono text-xs">{ozon}</td>
                        <td className="p-2 font-mono text-xs">{moy}</td>
                        <td className="p-2 text-right font-mono text-xs">
                          {stockItem ? stockItem.stock : '-'}
                        </td>
                        <td className="p-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMappingMutation.mutate(ozon)}
                            className="h-6 w-6"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              Нет связей
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
