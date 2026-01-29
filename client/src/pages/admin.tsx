import { useState } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { LogOut, Package, Image, Plus, Edit, Trash2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useAdminAuth } from '@/lib/admin-auth';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import type { Product, ProductVariant } from '@shared/schema';

type AdminTab = 'products' | 'banners' | 'add-product';

export default function Admin() {
  const { isAdmin, logout } = useAdminAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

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
            Товары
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
            Добавить товар
          </Button>
        </div>

        {activeTab === 'products' && (
          <ProductsManager 
            editingProduct={editingProduct} 
            setEditingProduct={setEditingProduct} 
          />
        )}
        {activeTab === 'banners' && <BannersManager />}
        {activeTab === 'add-product' && <AddProduct onSuccess={() => setActiveTab('products')} />}
      </div>
    </div>
  );
}

function ProductsManager({ 
  editingProduct, 
  setEditingProduct 
}: { 
  editingProduct: Product | null;
  setEditingProduct: (p: Product | null) => void;
}) {
  const { toast } = useToast();
  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ['/api/products'],
  });

  const updateMutation = useMutation({
    mutationFn: async (product: Product) => {
      return apiRequest('PATCH', `/api/admin/products/${product.id}`, product);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/products'] });
      toast({ title: 'Сохранено', description: 'Товар обновлён' });
      setEditingProduct(null);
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
      toast({ title: 'Удалено', description: 'Товар удалён' });
    },
  });

  if (isLoading) {
    return <p className="text-muted-foreground">Загрузка...</p>;
  }

  if (editingProduct) {
    return (
      <ProductEditor 
        product={editingProduct} 
        onSave={(p) => updateMutation.mutate(p)}
        onCancel={() => setEditingProduct(null)}
        isPending={updateMutation.isPending}
      />
    );
  }

  return (
    <div className="space-y-2" data-testid="products-list">
      {products?.map((product) => {
        const variants = product.variants as ProductVariant[];
        return (
          <Card key={product.id} className="border-primary/20">
            <CardContent className="p-3 flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{product.name}</p>
                <p className="text-xs text-muted-foreground">{variants.length} вариантов</p>
              </div>
              <div className="flex gap-1">
                <Button 
                  size="icon" 
                  variant="outline"
                  onClick={() => setEditingProduct(product)}
                  data-testid={`button-edit-${product.id}`}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button 
                  size="icon" 
                  variant="outline"
                  onClick={() => deleteMutation.mutate(product.id)}
                  data-testid={`button-delete-${product.id}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function ProductEditor({ 
  product, 
  onSave, 
  onCancel,
  isPending 
}: { 
  product: Product;
  onSave: (p: Product) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description || '');
  const [category, setCategory] = useState(product.category || '');
  const [variants, setVariants] = useState<ProductVariant[]>(product.variants as ProductVariant[]);

  const handleSave = () => {
    onSave({
      ...product,
      name,
      description,
      category,
      variants,
    });
  };

  const updateVariant = (index: number, field: keyof ProductVariant, value: any) => {
    const newVariants = [...variants];
    newVariants[index] = { ...newVariants[index], [field]: value };
    setVariants(newVariants);
  };

  return (
    <Card data-testid="product-editor">
      <CardHeader>
        <CardTitle className="text-lg">Редактирование товара</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium">Название</label>
          <Input 
            value={name} 
            onChange={(e) => setName(e.target.value)} 
            data-testid="input-product-name"
          />
        </div>
        <div>
          <label className="text-sm font-medium">Категория</label>
          <Input 
            value={category} 
            onChange={(e) => setCategory(e.target.value)}
            data-testid="input-product-category"
          />
        </div>
        <div>
          <label className="text-sm font-medium">Описание</label>
          <Textarea 
            value={description} 
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            data-testid="input-product-description"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Варианты ({variants.length})</label>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {variants.map((variant, index) => (
              <div key={variant.id} className="border rounded p-2 space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Цвет"
                    value={variant.color || ''}
                    onChange={(e) => updateVariant(index, 'color', e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    placeholder="Цена"
                    type="number"
                    value={variant.price}
                    onChange={(e) => updateVariant(index, 'price', Number(e.target.value))}
                    className="w-24"
                  />
                </div>
                <Input
                  placeholder="SKU"
                  value={variant.sku}
                  onChange={(e) => updateVariant(index, 'sku', e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={isPending} data-testid="button-save-product">
            <Save className="w-4 h-4 mr-2" />
            {isPending ? 'Сохранение...' : 'Сохранить'}
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Отмена
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function BannersManager() {
  const { toast } = useToast();
  const [bannerUrls, setBannerUrls] = useState(['', '', '']);

  const handleUpload = async (index: number, file: File) => {
    const formData = new FormData();
    formData.append('banner', file);
    formData.append('index', String(index));

    try {
      const res = await fetch('/api/admin/banners', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        toast({ title: 'Успешно', description: `Баннер ${index + 1} обновлён` });
      }
    } catch {
      toast({ title: 'Ошибка', description: 'Не удалось загрузить баннер', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4" data-testid="banners-manager">
      <p className="text-sm text-muted-foreground">
        Загрузите новые изображения для баннеров. Рекомендуемый размер: 1200x600px.
      </p>
      {[1, 2, 3].map((num, index) => (
        <Card key={num} className="border-primary/20">
          <CardContent className="p-3">
            <div className="flex items-center justify-between">
              <span className="font-medium">Баннер {num}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUpload(index, file);
                }}
                className="text-sm"
                data-testid={`input-banner-${num}`}
              />
            </div>
          </CardContent>
        </Card>
      ))}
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
  const [imageUrl, setImageUrl] = useState('');

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest('POST', '/api/admin/products', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/products'] });
      toast({ title: 'Создано', description: 'Товар добавлен' });
      setName('');
      setDescription('');
      setCategory('');
      setColor('');
      setPrice('');
      setSku('');
      setImageUrl('');
      onSuccess();
    },
    onError: () => {
      toast({ title: 'Ошибка', description: 'Не удалось создать товар', variant: 'destructive' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price || !sku) {
      toast({ title: 'Ошибка', description: 'Заполните обязательные поля', variant: 'destructive' });
      return;
    }
    createMutation.mutate({
      name,
      description,
      category,
      variants: [{
        color,
        price: Number(price),
        sku,
        images: imageUrl ? [imageUrl] : [],
      }],
    });
  };

  return (
    <Card data-testid="add-product-form">
      <CardHeader>
        <CardTitle className="text-lg">Добавить новый товар</CardTitle>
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
            <Input 
              value={category} 
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Например: CCW сумки"
              data-testid="input-new-category"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Описание</label>
            <Textarea 
              value={description} 
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Описание товара"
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
            <label className="text-sm font-medium">URL изображения</label>
            <Input 
              value={imageUrl} 
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://..."
              data-testid="input-new-image"
            />
          </div>
          <Button type="submit" disabled={createMutation.isPending} data-testid="button-create-product">
            <Plus className="w-4 h-4 mr-2" />
            {createMutation.isPending ? 'Создание...' : 'Создать товар'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
