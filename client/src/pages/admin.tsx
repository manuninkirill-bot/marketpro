import { useState, useRef } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { LogOut, Package, Image, Plus, Trash2, Save, X, Upload, ChevronDown, ChevronUp, GripVertical, ArrowUp, ArrowDown, Cloud, RefreshCw, Database } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAdminAuth } from '@/lib/admin-auth';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import type { Product, ProductVariant } from '@shared/schema';
import banner1 from '@/assets/banner1.png';
import banner2 from '@/assets/banner2.png';
import banner3 from '@/assets/banner3.png';

const CATEGORIES = ['Рюкзаки', 'Сумки', 'Ремни', 'Разгрузки', 'Подсумки', 'Аксессуары'] as const;
const defaultBannerImages = [banner1, banner2, banner3];

type AdminTab = 'products' | 'banners' | 'add-product' | 'ozon' | 'moysklad';

export default function Admin() {
  const { isAdmin, logout } = useAdminAuth();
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
        </div>

        {activeTab === 'products' && <ProductsManager />}
        {activeTab === 'ozon' && <OzonManager />}
        {activeTab === 'moysklad' && <MoySkladManager />}
        {activeTab === 'banners' && <BannersManager />}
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
  const { data: stockData } = useQuery<{ success: boolean; items: Array<{ sku: string; stock: number }> }>({
    queryKey: ['/api/admin/moysklad/stock'],
  });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editData, setEditData] = useState<{ [key: string]: Product }>({});

  const stockMap = new Map<string, number>();
  stockData?.items?.forEach(item => {
    stockMap.set(item.sku, item.stock);
  });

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

        return (
          <Card key={product.id} className="border-primary/30 overflow-hidden">
            <div 
              className="p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-muted/50"
              onClick={() => toggleExpand(product)}
            >
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{product.name}</p>
                <p className="text-xs text-muted-foreground">{(product.variants as ProductVariant[]).length} вариантов</p>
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
                  <label className="text-sm font-medium block mb-2">Варианты ({variants.length})</label>
                  <div className="space-y-4">
                    {variants.map((variant, vIndex) => (
                      <div key={variant.id} className="border rounded-lg p-3 space-y-3 bg-muted/30">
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
                          {stockMap.has(variant.sku) && (
                            <div className={`mt-1 text-xs font-medium ${
                              (stockMap.get(variant.sku) || 0) <= 0 ? 'text-red-500' : 
                              (stockMap.get(variant.sku) || 0) < 5 ? 'text-orange-500' : 'text-green-600'
                            }`}>
                              Остаток: {stockMap.get(variant.sku)} шт
                            </div>
                          )}
                          {!stockMap.has(variant.sku) && variant.sku && (
                            <div className="mt-1 text-xs text-muted-foreground">
                              Остаток: нет данных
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
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                                  <div className="flex gap-1">
                                    <button
                                      type="button"
                                      onClick={() => moveImage(product.id, vIndex, imgIndex, 'up')}
                                      disabled={imgIndex === 0}
                                      className="bg-white/90 text-black rounded p-1 disabled:opacity-30"
                                    >
                                      <ArrowUp className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => moveImage(product.id, vIndex, imgIndex, 'down')}
                                      disabled={imgIndex === (variant.images?.length || 0) - 1}
                                      className="bg-white/90 text-black rounded p-1 disabled:opacity-30"
                                    >
                                      <ArrowDown className="w-3 h-3" />
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const newImages = variant.images?.filter((_, i) => i !== imgIndex) || [];
                                      updateVariantImages(product.id, vIndex, newImages);
                                    }}
                                    className="bg-destructive text-white rounded p-1"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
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

function AddProduct({ onSuccess }: { onSuccess: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [color, setColor] = useState('');
  const [price, setPrice] = useState('');
  const [sku, setSku] = useState('');
  const [imageUrls, setImageUrls] = useState<(string | null)[]>(Array(15).fill(null));
  const [uploading, setUploading] = useState<number | null>(null);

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
      setColor('');
      setPrice('');
      setSku('');
      setImageUrls(Array(15).fill(null));
      onSuccess();
    },
    onError: () => {
      toast({ title: 'Ошибка', description: 'Не удалось создать объявление', variant: 'destructive' });
    },
  });

  const handleFileUpload = async (index: number, file: File) => {
    setUploading(index);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        const newUrls = [...imageUrls];
        newUrls[index] = data.url;
        setImageUrls(newUrls);
        toast({ title: 'Загружено', description: `Фото ${index + 1} добавлено` });
      } else {
        toast({ title: 'Ошибка', description: 'Не удалось загрузить фото', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Ошибка', description: 'Не удалось загрузить фото', variant: 'destructive' });
    } finally {
      setUploading(null);
    }
  };

  const removeImage = (index: number) => {
    const newUrls = [...imageUrls];
    newUrls[index] = null;
    setImageUrls(newUrls);
  };

  const moveImage = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= imageUrls.length) return;
    const newUrls = [...imageUrls];
    [newUrls[index], newUrls[newIndex]] = [newUrls[newIndex], newUrls[index]];
    setImageUrls(newUrls);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price || !sku) {
      toast({ title: 'Ошибка', description: 'Заполните обязательные поля', variant: 'destructive' });
      return;
    }
    const validImages = imageUrls.filter((url): url is string => url !== null);
    createMutation.mutate({
      name,
      description,
      category,
      variants: [{
        color,
        price: Number(price),
        sku,
        images: validImages,
      }],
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
            <label className="text-sm font-medium">Категория *</label>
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
            <label className="text-sm font-medium">Описание</label>
            <Textarea 
              value={description} 
              onChange={(e) => setDescription(e.target.value)}
              rows={8}
              className="resize-y min-h-[150px]"
              placeholder="Подробное описание товара..."
              data-testid="input-new-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-sm font-medium">Цвет</label>
              <Input 
                value={color} 
                onChange={(e) => setColor(e.target.value)}
                placeholder="Black"
                data-testid="input-new-color"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Цена *</label>
              <Input 
                type="number"
                value={price} 
                onChange={(e) => setPrice(e.target.value)}
                placeholder="3000"
                data-testid="input-new-price"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium">Артикул (SKU) *</label>
            <Input 
              value={sku} 
              onChange={(e) => setSku(e.target.value)}
              placeholder="HT-BAG-001"
              data-testid="input-new-sku"
            />
          </div>

          <div>
            <label className="text-sm font-medium block mb-2">
              Фото ({imageUrls.filter(u => u !== null).length}/15) - можно менять порядок
            </label>
            
            <div className="grid grid-cols-3 gap-2">
              {imageUrls.map((url, index) => (
                <div key={index} className="relative aspect-square border-2 border-dashed border-primary/30 rounded-lg overflow-hidden bg-muted/30">
                  {url ? (
                    <div className="relative w-full h-full group">
                      <img 
                        src={url} 
                        alt="" 
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => moveImage(index, 'up')}
                            disabled={index === 0 || !imageUrls[index - 1]}
                            className="bg-white/90 text-black rounded p-1 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveImage(index, 'down')}
                            disabled={index === imageUrls.length - 1 || !imageUrls[index + 1]}
                            className="bg-white/90 text-black rounded p-1 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="bg-destructive text-white rounded p-1"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs text-center py-1">
                        Фото {index + 1}
                      </span>
                    </div>
                  ) : (
                    <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors">
                      {uploading === index ? (
                        <span className="text-xs text-muted-foreground">Загрузка...</span>
                      ) : (
                        <>
                          <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                          <span className="text-xs text-muted-foreground">Фото {index + 1}</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploading !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(index, file);
                        }}
                        data-testid={`input-photo-${index + 1}`}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Наведите на фото для изменения порядка или удаления. Максимум 15 фото.
            </p>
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
      const response = await apiRequest('/api/admin/ozon/import', {
        method: 'POST',
      });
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
