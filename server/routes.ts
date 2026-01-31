import type { Express } from 'express';
import { createServer, type Server } from 'http';
import { storage } from './storage';
import { setupTelegramBot, handleTelegramUpdate } from './telegram-bot';
import { checkMoySkladConnection, createCustomerOrder, getAllStockItems } from './moysklad';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: imageStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images allowed'));
    }
  }
});

let telegramToken: string | null = null;

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  telegramToken = await setupTelegramBot();
  // Get all products
  app.get('/api/products', async (req, res) => {
    try {
      const products = await storage.getProducts();
      res.json(products);
    } catch (error) {
      console.error('Error fetching products:', error);
      res.status(500).json({ error: 'Failed to fetch products' });
    }
  });

  // Get single product by ID
  app.get('/api/products/:id', async (req, res) => {
    try {
      const product = await storage.getProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }
      res.json(product);
    } catch (error) {
      console.error('Error fetching product:', error);
      res.status(500).json({ error: 'Failed to fetch product' });
    }
  });

  // Refresh products cache
  app.post('/api/products/refresh', async (req, res) => {
    try {
      const products = await storage.refreshProducts();
      res.json({ success: true, count: products.length });
    } catch (error) {
      console.error('Error refreshing products:', error);
      res.status(500).json({ error: 'Failed to refresh products' });
    }
  });

  // Telegram webhook endpoint
  app.post('/api/telegram-webhook', async (req, res) => {
    try {
      if (telegramToken) {
        await handleTelegramUpdate(req.body, telegramToken);
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Telegram webhook error:', error);
      res.json({ ok: true });
    }
  });

  // Admin authentication and user management
  const adminsFile = path.join(process.cwd(), 'admins.json');
  
  interface AdminUser {
    username: string;
    password: string;
    isSuperAdmin: boolean;
  }

  const SUPER_ADMIN: AdminUser = {
    username: 'superadmin',
    password: 'A12345',
    isSuperAdmin: true
  };

  const loadAdmins = (): AdminUser[] => {
    try {
      if (fs.existsSync(adminsFile)) {
        const data = fs.readFileSync(adminsFile, 'utf-8');
        return JSON.parse(data);
      }
    } catch {}
    return [];
  };

  const saveAdmins = (admins: AdminUser[]) => {
    fs.writeFileSync(adminsFile, JSON.stringify(admins, null, 2));
  };

  app.post('/api/admin/auth', (req, res) => {
    const { username, password } = req.body;
    
    if (username === SUPER_ADMIN.username && password === SUPER_ADMIN.password) {
      return res.json({ success: true, isSuperAdmin: true });
    }
    
    const admins = loadAdmins();
    const admin = admins.find(a => a.username === username && a.password === password);
    
    if (admin) {
      return res.json({ success: true, isSuperAdmin: false });
    }
    
    res.status(401).json({ error: 'Invalid credentials' });
  });

  app.get('/api/admin/users', (req, res) => {
    const admins = loadAdmins();
    res.json(admins.map(a => ({ username: a.username })));
  });

  app.post('/api/admin/users', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }
    
    if (username === 'superadmin') {
      return res.status(400).json({ error: 'Cannot use reserved username' });
    }
    
    const admins = loadAdmins();
    
    if (admins.length >= 5) {
      return res.status(400).json({ error: 'Maximum 5 sub-admins allowed' });
    }
    
    if (admins.some(a => a.username === username)) {
      return res.status(400).json({ error: 'Username already exists' });
    }
    
    admins.push({ username, password, isSuperAdmin: false });
    saveAdmins(admins);
    
    res.json({ success: true });
  });

  app.delete('/api/admin/users/:username', (req, res) => {
    const { username } = req.params;
    const admins = loadAdmins();
    const filtered = admins.filter(a => a.username !== username);
    
    if (filtered.length === admins.length) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    saveAdmins(filtered);
    res.json({ success: true });
  });

  // Admin API endpoints
  app.patch('/api/admin/products/:id', async (req, res) => {
    try {
      const updated = await storage.updateProduct(req.params.id, req.body);
      if (!updated) {
        return res.status(404).json({ error: 'Product not found' });
      }
      res.json(updated);
    } catch (error) {
      console.error('Error updating product:', error);
      res.status(500).json({ error: 'Failed to update product' });
    }
  });

  app.delete('/api/admin/products/:id', async (req, res) => {
    try {
      const deleted = await storage.deleteProduct(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: 'Product not found' });
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting product:', error);
      res.status(500).json({ error: 'Failed to delete product' });
    }
  });

  app.post('/api/admin/products', async (req, res) => {
    try {
      const { name, description, category, brand, variants } = req.body;
      const variantsWithIds = variants.map((v: any, i: number) => ({
        ...v,
        id: v.id || `variant-${Date.now()}-${i}`,
      }));
      const product = await storage.createProduct({
        name,
        description: description || '',
        category: category || '',
        brand: brand || 'Другие',
        variants: variantsWithIds,
      });
      res.json(product);
    } catch (error) {
      console.error('Error creating product:', error);
      res.status(500).json({ error: 'Failed to create product' });
    }
  });

  // Auto-assign brands based on product names
  app.post('/api/admin/auto-assign-brands', async (req, res) => {
    try {
      const products = await storage.getProducts();
      let updated = 0;
      
      for (const product of products) {
        const name = product.name.toLowerCase();
        let brand = 'Другие';
        
        if (name.includes('helikon') || name.includes('helicon')) {
          brand = 'Helikon-Tex';
        } else if (name.includes('5.11')) {
          brand = '5.11';
        } else if (name.includes('mystery ranch') || (name.includes('mystery') && name.includes('ranch'))) {
          brand = 'Mystery Ranch';
        } else if (name.includes('eberlestock')) {
          brand = 'Eberlestock';
        }
        
        if (product.brand !== brand) {
          await storage.updateProduct(product.id, { ...product, brand });
          updated++;
        }
      }
      
      res.json({ success: true, updated, total: products.length });
    } catch (error) {
      console.error('Error auto-assigning brands:', error);
      res.status(500).json({ error: 'Failed to auto-assign brands' });
    }
  });

  // Upload image endpoint
  app.post('/api/admin/upload', upload.single('image'), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }
      const imageUrl = `/uploads/${req.file.filename}`;
      res.json({ url: imageUrl });
    } catch (error) {
      console.error('Error uploading image:', error);
      res.status(500).json({ error: 'Failed to upload image' });
    }
  });

  // Serve uploaded files
  app.use('/uploads', (await import('express')).default.static(uploadsDir));

  // Logo API
  const logoFile = path.join(process.cwd(), 'logo-config.json');
  
  const loadLogoUrl = (): string | null => {
    try {
      if (fs.existsSync(logoFile)) {
        const data = fs.readFileSync(logoFile, 'utf-8');
        const parsed = JSON.parse(data);
        return parsed.url || null;
      }
    } catch {}
    return null;
  };

  const saveLogoUrl = (url: string) => {
    fs.writeFileSync(logoFile, JSON.stringify({ url }, null, 2));
  };

  app.get('/api/logo', (req, res) => {
    const url = loadLogoUrl();
    res.json({ url });
  });

  app.post('/api/admin/logo', upload.single('logo'), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }
      const logoUrl = `/uploads/${req.file.filename}`;
      saveLogoUrl(logoUrl);
      res.json({ url: logoUrl });
    } catch (error) {
      console.error('Error uploading logo:', error);
      res.status(500).json({ error: 'Failed to upload logo' });
    }
  });

  app.delete('/api/admin/logo', (req, res) => {
    try {
      if (fs.existsSync(logoFile)) {
        fs.unlinkSync(logoFile);
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Error resetting logo:', error);
      res.status(500).json({ error: 'Failed to reset logo' });
    }
  });

  // Company Info API
  const companyInfoFile = path.join(process.cwd(), 'company-info.json');
  
  const loadCompanyInfo = (): string => {
    try {
      if (fs.existsSync(companyInfoFile)) {
        const data = fs.readFileSync(companyInfoFile, 'utf-8');
        const parsed = JSON.parse(data);
        return parsed.info || '';
      }
    } catch {}
    return '';
  };

  const saveCompanyInfo = (info: string) => {
    fs.writeFileSync(companyInfoFile, JSON.stringify({ info }, null, 2));
  };

  app.get('/api/company-info', (req, res) => {
    const info = loadCompanyInfo();
    res.json({ info });
  });

  app.post('/api/admin/company-info', (req, res) => {
    try {
      const { info } = req.body;
      if (typeof info !== 'string') {
        return res.status(400).json({ error: 'Invalid info' });
      }
      saveCompanyInfo(info);
      res.json({ success: true, info });
    } catch (error) {
      console.error('Error saving company info:', error);
      res.status(500).json({ error: 'Failed to save company info' });
    }
  });

  // Banners API
  const bannersFile = path.join(process.cwd(), 'banners.json');
  
  const loadBanners = (): string[] => {
    try {
      if (fs.existsSync(bannersFile)) {
        const data = fs.readFileSync(bannersFile, 'utf-8');
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return [];
  };

  const saveBanners = (banners: string[]) => {
    fs.writeFileSync(bannersFile, JSON.stringify(banners, null, 2));
  };

  app.get('/api/banners', (req, res) => {
    res.json(loadBanners());
  });

  app.post('/api/admin/banners', upload.single('banner'), (req, res) => {
    try {
      const index = parseInt(req.body.index || '0', 10);
      const banners = loadBanners();
      
      if (req.file) {
        const imageUrl = `/uploads/${req.file.filename}`;
        while (banners.length <= index) {
          banners.push('');
        }
        banners[index] = imageUrl;
        saveBanners(banners.filter(b => b));
      }
      
      res.json({ success: true, banners: loadBanners() });
    } catch (error) {
      console.error('Error uploading banner:', error);
      res.status(500).json({ error: 'Failed to upload banner' });
    }
  });

  app.post('/api/admin/banners/reorder', (req, res) => {
    try {
      const { banners } = req.body;
      if (Array.isArray(banners)) {
        saveBanners(banners.filter(b => b));
      }
      res.json({ success: true, banners: loadBanners() });
    } catch (error) {
      console.error('Error reordering banners:', error);
      res.status(500).json({ error: 'Failed to reorder banners' });
    }
  });

  app.delete('/api/admin/banners/:index', (req, res) => {
    try {
      const index = parseInt(req.params.index, 10);
      const banners = loadBanners();
      if (index >= 0 && index < banners.length) {
        banners.splice(index, 1);
        saveBanners(banners);
      }
      res.json({ success: true, banners: loadBanners() });
    } catch (error) {
      console.error('Error deleting banner:', error);
      res.status(500).json({ error: 'Failed to delete banner' });
    }
  });

  // Ozon Seller API Integration
  app.post('/api/admin/ozon/import', async (req, res) => {
    try {
      const clientId = process.env.OZON_CLIENT_ID;
      const apiKey = process.env.OZON_API_KEY;
      
      if (!clientId || !apiKey) {
        return res.status(400).json({ error: 'Ozon API credentials not configured' });
      }

      // Step 1: Get ALL product IDs with pagination
      let allProductIds: number[] = [];
      let lastId = '';
      
      while (true) {
        const listResponse = await fetch('https://api-seller.ozon.ru/v3/product/list', {
          method: 'POST',
          headers: {
            'Client-Id': clientId,
            'Api-Key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            filter: { visibility: 'ALL' },
            limit: 1000,
            last_id: lastId,
          }),
        });

        if (!listResponse.ok) {
          const errorText = await listResponse.text();
          console.error('Ozon list error:', errorText);
          return res.status(500).json({ error: 'Failed to fetch Ozon products list' });
        }

        const listData = await listResponse.json() as any;
        const items = listData.result?.items || [];
        const ids = items.map((item: any) => item.product_id);
        allProductIds = allProductIds.concat(ids);
        
        lastId = listData.result?.last_id || '';
        console.log(`Fetched ${ids.length} products, total: ${allProductIds.length}, lastId: ${lastId}`);
        
        if (!lastId || ids.length === 0) break;
      }
      
      if (allProductIds.length === 0) {
        return res.json({ success: true, imported: 0, message: 'No products found in Ozon' });
      }
      
      console.log(`Found ${allProductIds.length} total product IDs, fetching details...`);

      // Step 2: Get detailed product info in batches (max 1000 per request)
      let allOzonProducts: any[] = [];
      
      for (let i = 0; i < allProductIds.length; i += 1000) {
        const batchIds = allProductIds.slice(i, i + 1000);
        
        const infoResponse = await fetch('https://api-seller.ozon.ru/v3/product/info/list', {
          method: 'POST',
          headers: {
            'Client-Id': clientId,
            'Api-Key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            product_id: batchIds,
          }),
        });

        if (!infoResponse.ok) {
          const errorText = await infoResponse.text();
          console.error('Ozon info error:', errorText);
          continue;
        }

        const infoData = await infoResponse.json() as any;
        const products = infoData.result?.items || infoData.items || [];
        allOzonProducts = allOzonProducts.concat(products);
        console.log(`Fetched details for batch ${Math.floor(i/1000) + 1}, got ${products.length} products`);
      }
      
      const ozonProducts = allOzonProducts;

      // Step 3: Get descriptions via /v2/product/info/description (parallel with rate limiting)
      const descriptionsMap = new Map<number, string>();
      console.log('Fetching product descriptions...');
      
      // Helper to fetch single description
      const fetchDesc = async (productId: number, offerId: string): Promise<void> => {
        try {
          const descResponse = await fetch('https://api-seller.ozon.ru/v1/product/info/description', {
            method: 'POST',
            headers: {
              'Client-Id': clientId,
              'Api-Key': apiKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ offer_id: offerId }),
          });

          if (descResponse.ok) {
            const descData = await descResponse.json() as any;
            const desc = descData.result?.description;
            if (desc) {
              // Clean HTML tags from description
              const cleanDesc = desc.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '');
              descriptionsMap.set(productId, cleanDesc);
            }
          }
        } catch (err) {
          // Silently continue on error
        }
      };
      
      // Fetch descriptions in parallel batches of 50
      const productsWithOffers = ozonProducts.filter((p: any) => p.offer_id);
      for (let i = 0; i < productsWithOffers.length; i += 50) {
        const batch = productsWithOffers.slice(i, i + 50);
        await Promise.all(batch.map((p: any) => fetchDesc(p.id, p.offer_id)));
        console.log(`Fetched descriptions batch ${Math.floor(i/50) + 1}/${Math.ceil(productsWithOffers.length/50)}, got ${descriptionsMap.size} total`);
      }

      // Step 3b: Fallback - get descriptions from attributes for products without description
      const missingDescIds = ozonProducts.filter((p: any) => !descriptionsMap.has(p.id)).map((p: any) => p.id);
      console.log(`Fetching ${missingDescIds.length} missing descriptions from attributes...`);
      
      // Helper to fetch descriptions from attributes (batch of 100)
      const fetchAttrDescs = async (productIds: number[]): Promise<void> => {
        try {
          const attrResponse = await fetch('https://api-seller.ozon.ru/v4/product/info/attributes', {
            method: 'POST',
            headers: {
              'Client-Id': clientId,
              'Api-Key': apiKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ filter: { product_id: productIds }, limit: 100 }),
          });

          if (attrResponse.ok) {
            const attrData = await attrResponse.json() as any;
            if (attrData.result) {
              for (const item of attrData.result) {
                const attrs = item.attributes || [];
                // Attribute 4191 is the description
                const descAttr = attrs.find((a: any) => a.id === 4191);
                if (descAttr?.values?.[0]?.value) {
                  // Clean HTML tags from description
                  const cleanDesc = descAttr.values[0].value.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '');
                  descriptionsMap.set(item.id, cleanDesc);
                }
              }
            }
          }
        } catch (err) {
          // Silently continue on error
        }
      };
      
      // Fetch in batches of 100
      for (let i = 0; i < missingDescIds.length; i += 100) {
        const batch = missingDescIds.slice(i, i + 100);
        await fetchAttrDescs(batch);
        console.log(`Fetched attr descriptions batch ${Math.floor(i/100) + 1}/${Math.ceil(missingDescIds.length/100)}, got ${descriptionsMap.size} total`);
      }

      // Step 4: Group products by model_id and convert
      console.log('Grouping products by model...');
      
      // Group by model_id
      const modelGroups = new Map<number, any[]>();
      const standAloneProducts: any[] = [];
      
      for (const op of ozonProducts) {
        const modelId = op.model_info?.model_id;
        if (modelId && op.model_info?.count > 1) {
          if (!modelGroups.has(modelId)) {
            modelGroups.set(modelId, []);
          }
          modelGroups.get(modelId)!.push(op);
        } else {
          standAloneProducts.push(op);
        }
      }
      
      console.log(`Found ${modelGroups.size} product groups with variants, ${standAloneProducts.length} standalone products`);
      
      let imported = 0;
      
      // Process grouped products (multiple color variants)
      for (const [modelId, variants] of modelGroups) {
        // Use first variant as base product
        const firstVariant = variants[0];
        const baseName = getBaseProductName(firstVariant.name);
        const category = mapCategoryByName(firstVariant.name);
        // Find description from any variant in the group
        let description = '';
        for (const v of variants) {
          if (descriptionsMap.has(v.id)) {
            description = descriptionsMap.get(v.id)!;
            break;
          }
        }
        
        // Create variants array
        const productVariants = variants.map((v: any) => {
          let images: string[] = [];
          if (v.images && Array.isArray(v.images)) {
            images = v.images.filter((img: any) => typeof img === 'string' && img.startsWith('http'));
          }
          
          const color = extractColorFromName(v.name) || 'Стандартный';
          const numericSku = v.sources?.[0]?.sku?.toString() || v.id.toString();
          const price = parseFloat(v.price || v.marketing_price || '0');
          
          return {
            id: `ozon-${v.id}`,
            sku: numericSku,
            price: price,
            images: images.slice(0, 10),
            color: color,
          };
        });
        
        const product = {
          name: baseName || firstVariant.name,
          description: description,
          category: category,
          variants: productVariants,
        };
        
        await storage.createProduct(product);
        imported++;
      }
      
      // Process standalone products (no variants)
      for (const op of standAloneProducts) {
        let images: string[] = [];
        if (op.images && Array.isArray(op.images)) {
          images = op.images.filter((img: any) => typeof img === 'string' && img.startsWith('http'));
        }
        
        const price = parseFloat(op.price || op.marketing_price || '0');
        const description = descriptionsMap.get(op.id) || '';
        const numericSku = op.sources?.[0]?.sku?.toString() || op.id.toString();
        const color = extractColorFromName(op.name) || '';
        const category = mapCategoryByName(op.name);
        
        const product = {
          name: op.name || 'Без названия',
          description: description,
          category: category,
          variants: [{
            id: `ozon-${op.id}`,
            sku: numericSku,
            price: price,
            images: images.slice(0, 10),
            color: color,
          }],
        };

        await storage.createProduct(product);
        imported++;
      }
      
      console.log(`Imported ${imported} products total`);

      res.json({ success: true, imported, total: ozonProducts.length });
    } catch (error) {
      console.error('Error importing from Ozon:', error);
      res.status(500).json({ error: 'Failed to import products from Ozon' });
    }
  });

  // Check Ozon connection
  app.get('/api/admin/ozon/status', async (req, res) => {
    try {
      const clientId = process.env.OZON_CLIENT_ID;
      const apiKey = process.env.OZON_API_KEY;
      
      if (!clientId || !apiKey) {
        return res.json({ connected: false, message: 'API ключи не настроены' });
      }

      const response = await fetch('https://api-seller.ozon.ru/v3/product/list', {
        method: 'POST',
        headers: {
          'Client-Id': clientId,
          'Api-Key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filter: { visibility: 'ALL' },
          limit: 1,
        }),
      });

      if (response.ok) {
        const data = await response.json() as any;
        const total = data.result?.total || 0;
        res.json({ connected: true, message: `Подключено. Товаров в Ozon: ${total}` });
      } else {
        res.json({ connected: false, message: 'Ошибка авторизации' });
      }
    } catch (error) {
      res.json({ connected: false, message: 'Ошибка подключения' });
    }
  });

  // MoySklad CRM Integration
  app.get('/api/admin/moysklad/status', async (req, res) => {
    const status = await checkMoySkladConnection();
    res.json(status);
  });

  // Get stock from MoySklad
  app.get('/api/admin/moysklad/stock', async (req, res) => {
    try {
      const stockItems = await getAllStockItems();
      res.json({ success: true, items: stockItems, count: stockItems.length });
    } catch (error) {
      console.error('Error fetching stock:', error);
      res.status(500).json({ error: 'Failed to fetch stock' });
    }
  });

  // SKU Mapping API - links Ozon SKUs to MoySklad article codes
  const skuMappingFile = path.join(process.cwd(), 'sku-mapping.json');
  
  const loadSkuMapping = (): Record<string, string> => {
    try {
      if (fs.existsSync(skuMappingFile)) {
        return JSON.parse(fs.readFileSync(skuMappingFile, 'utf-8'));
      }
    } catch {}
    return {};
  };

  const saveSkuMapping = (mapping: Record<string, string>) => {
    fs.writeFileSync(skuMappingFile, JSON.stringify(mapping, null, 2));
  };

  app.get('/api/admin/sku-mapping', (req, res) => {
    res.json(loadSkuMapping());
  });

  app.post('/api/admin/sku-mapping', (req, res) => {
    try {
      const { ozonSku, moyskladSku } = req.body;
      if (!ozonSku || !moyskladSku) {
        return res.status(400).json({ error: 'Both SKUs required' });
      }
      const mapping = loadSkuMapping();
      mapping[ozonSku] = moyskladSku;
      saveSkuMapping(mapping);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to save mapping' });
    }
  });

  app.delete('/api/admin/sku-mapping/:ozonSku', (req, res) => {
    try {
      const mapping = loadSkuMapping();
      delete mapping[req.params.ozonSku];
      saveSkuMapping(mapping);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete mapping' });
    }
  });

  // Bulk update SKU mapping
  app.post('/api/admin/sku-mapping/bulk', (req, res) => {
    try {
      const { mappings } = req.body;
      if (!mappings || typeof mappings !== 'object') {
        return res.status(400).json({ error: 'Invalid mappings' });
      }
      saveSkuMapping(mappings);
      res.json({ success: true, count: Object.keys(mappings).length });
    } catch (error) {
      res.status(500).json({ error: 'Failed to save mappings' });
    }
  });

  // Public stock API for filtering products by availability
  app.get('/api/stock', async (req, res) => {
    try {
      const stockItems = await getAllStockItems();
      const skuMapping = loadSkuMapping();
      
      // Create stock map using MoySklad SKUs
      const moyskladStockMap: Record<string, number> = {};
      stockItems.forEach(item => {
        moyskladStockMap[item.sku] = item.stock;
      });
      
      // Return stock mapped by Ozon SKU (via mapping) + original MoySklad SKUs
      const stockMap: Record<string, number> = { ...moyskladStockMap };
      
      // Add mapped Ozon SKUs with their corresponding stock
      Object.entries(skuMapping).forEach(([ozonSku, moyskladSku]) => {
        const stock = moyskladStockMap[moyskladSku];
        if (stock !== undefined) {
          stockMap[ozonSku] = stock;
        }
      });
      
      res.json(stockMap);
    } catch (error) {
      console.error('Error fetching public stock:', error);
      res.json({});
    }
  });

  // Create order in MoySklad
  app.post('/api/orders', async (req, res) => {
    try {
      const { customer, items } = req.body;
      
      if (!customer?.name || !customer?.phone || !items?.length) {
        return res.status(400).json({ error: 'Необходимо указать имя, телефон и товары' });
      }

      const result = await createCustomerOrder(customer, items);
      
      if (result.success) {
        res.json({
          success: true,
          orderNumber: result.orderNumber,
          message: `Заказ ${result.orderNumber} создан`
        });
      } else {
        res.status(500).json({ success: false, error: result.error });
      }
    } catch (error) {
      console.error('Error creating order:', error);
      res.status(500).json({ error: 'Ошибка создания заказа' });
    }
  });

  // Send order to Telegram
  app.post('/api/orders/telegram', async (req, res) => {
    try {
      const { customer, items, total, customChatId } = req.body;
      
      if (!customer || !items || !total) {
        return res.status(400).json({ error: 'Missing order data' });
      }

      const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
      const DEFAULT_CHAT_ID = process.env.MANAGER_TELEGRAM_CHAT_ID || '';
      const CHAT_ID = customChatId || DEFAULT_CHAT_ID; // Используем кастомный chat_id если указан
      
      if (!TELEGRAM_BOT_TOKEN) {
        console.error('TELEGRAM_BOT_TOKEN not configured');
        return res.status(500).json({ error: 'Telegram not configured' });
      }
      
      if (!CHAT_ID) {
        console.error('No chat ID provided');
        return res.status(500).json({ error: 'Chat ID not configured' });
      }

      let message = `🛒 *НОВЫЙ ЗАКАЗ*\n\n`;
      message += `📦 *Данные для СДЭК:*\n`;
      message += `ФИО: ${customer.fullName}\n`;
      message += `Телефон: ${customer.phone}\n`;
      message += `Город: ${customer.city}\n`;
      message += `Пункт СДЭК: ${customer.cdekPoint}\n\n`;
      message += `📋 *Товары:*\n`;
      
      for (const item of items) {
        message += `• ${item.name}\n`;
        message += `  Вариант: ${item.variant}\n`;
        message += `  SKU: ${item.sku}\n`;
        message += `  Кол-во: ${item.quantity} × ${item.price.toLocaleString('ru-RU')} ₽ = ${item.total.toLocaleString('ru-RU')} ₽\n`;
      }
      
      message += `\n💰 *Итого: ${total.toLocaleString('ru-RU')} ₽*`;

      const telegramUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
      
      const response = await fetch(telegramUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: CHAT_ID,
          text: message,
          parse_mode: 'Markdown'
        })
      });

      const result = await response.json();
      
      if (result.ok) {
        res.json({ success: true, message: 'Order sent to Telegram' });
      } else {
        console.error('Telegram API error:', result);
        res.status(500).json({ error: 'Failed to send to Telegram', details: result.description });
      }
    } catch (error) {
      console.error('Error sending order to Telegram:', error);
      res.status(500).json({ error: 'Failed to send order' });
    }
  });

  return httpServer;
}

// Map product to category by name keywords
function mapCategoryByName(name: string): string {
  const lowerName = name.toLowerCase();
  
  // Сумки (check first before ремни because "поясная сумка" contains "пояс")
  if (lowerName.includes('сумка') || lowerName.includes('bag') || 
      lowerName.includes('messenger') || lowerName.includes('courier') ||
      lowerName.includes('bandicoot') || lowerName.includes('urban courier')) {
    return 'Сумки';
  }
  
  // Рюкзаки
  if (lowerName.includes('рюкзак') || lowerName.includes('backpack') || lowerName.includes('pack ')) {
    return 'Рюкзаки';
  }
  
  // Ремни -> Аксессуары
  if (lowerName.includes('ремень') || lowerName.includes('belt')) {
    return 'Аксессуары';
  }
  
  // Разгрузки (plate carriers, vests)
  if (lowerName.includes('разгрузк') || lowerName.includes('plate carrier') || 
      lowerName.includes('плитник') || lowerName.includes('бронежилет') ||
      lowerName.includes('chest rig') || lowerName.includes('жилет')) {
    return 'Разгрузки';
  }
  
  // Подсумки
  if (lowerName.includes('подсумок') || lowerName.includes('pouch') || 
      lowerName.includes('вставка') || lowerName.includes('insert') ||
      lowerName.includes('органайзер')) {
    return 'Подсумки';
  }
  
  // Аксессуары (default)
  return 'Аксессуары';
}

// Extract color from product name
function extractColorFromName(name: string): string {
  // Comprehensive list of tactical gear colors
  // IMPORTANT: Multi-word colors MUST come before single-word colors to match correctly
  const colors = [
    // Compound colors (regex pattern for things like "Black/Grey", "Green/Coyote") - FIRST
    '[A-Za-z]+\\/[A-Za-z]+',
    // Multi-word colors (must come before single words they contain)
    'Multicam Black', 'True Black', 'Stonewash Black',
    'Shadow Grey', 'Wolf Grey', 'Mineral Grey', 'Urban Grey',
    'Ranger Green', 'Adaptive Green', 'Foliage Green', 'OD Green', 'Olive Green', 'Military Green', 'Ol Green',
    'Flat Dark Earth', 'Navy Blue', 'Dark Teal', 'Sentinel Blue',
    'Tiger Stripe', 'US Woodland', 'PL Woodland', 'Crimson Sky',
    // Camo patterns  
    'Multicam', 'MultiCam', 'Woodland', 'Flecktarn', 'Vegetato',
    'Kryptek', 'A-TACS', 'Digital', 'Marpat', 'Tropentarn', 'Pencott',
    // 5.11 specific colors
    'Sandstone', 'Volcanic', 'Python', 'Turbulence', 'Coal', 'Kangaroo',
    // Tactical colors
    'Coyote', 'Olive', 'Storm', 'Tungsten', 'Tung',
    'Khaki', 'Sand', 'Desert', 'Earth', 'FDE', 'Pacific', 'Cadet',
    // Special
    'RAL7013', 'RAL\\d+', 'Emerald', 'Rock', 'Curry', 'Clay', 'CCE',
    // Russian colors
    'Хаки', 'Черный', 'Белый', 'Серый', 'Зеленый', 'Синий', 'Коричневый', 'Песочный', 'Бежевый', 'Оливковый',
    // Basic single-word colors (LAST - so multi-word colors match first)
    'Black', 'White', 'Grey', 'Gray', 'Green', 'Blue', 'Red', 'Brown', 'Tan', 'Orange', 'Yellow', 'Pink', 'Purple', 'Beige', 'Navy', 'OD',
  ];
  
  // Create pattern from colors list - also handle color before size (S, M, L, XL, XXL, etc.)
  const colorPattern = new RegExp(`\\s+(${colors.join('|')})(?:\\s+(?:XS|S|M|L|XL|XXL|2XL|3XL|\\d+|US))?\\s*$`, 'i');
  const match = name.match(colorPattern);
  
  if (match) {
    return match[1].trim();
  }
  
  return '';
}

// Get base product name without color and size
function getBaseProductName(name: string): string {
  let result = name;
  
  // Remove size suffix (XS, S, M, L, XL, XXL, etc.)
  result = result.replace(/\s+(XS|S|M|L|XL|XXL|2XL|3XL|S\/M|M\/L|L\/XL)\s*$/i, '').trim();
  
  // Extract and remove color
  const color = extractColorFromName(result);
  if (color) {
    // Escape special regex characters in color
    const escapedColor = color.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(`\\s*${escapedColor}\\s*$`, 'i'), '').trim();
  }
  
  // Remove trailing size again (in case it was after color)
  result = result.replace(/\s+(XS|S|M|L|XL|XXL|2XL|3XL|S\/M|M\/L|L\/XL)\s*$/i, '').trim();
  
  return result;
}

// Map Ozon category ID to our categories (legacy fallback)
function mapOzonCategory(categoryId: number | undefined): string {
  const categoryMap: Record<number, string> = {
    17027492: 'Рюкзаки',
    17027493: 'Сумки',
    17027494: 'Аксессуары',
    17027495: 'Разгрузки',
    17027496: 'Подсумки',
    17027497: 'Аксессуары',
  };
  
  return categoryMap[categoryId || 0] || 'Аксессуары';
}
