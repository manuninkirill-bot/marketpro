import type { Express } from 'express';
import { createServer, type Server } from 'http';
import { storage } from './storage';
import { setupTelegramBot, handleTelegramUpdate } from './telegram-bot';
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
      const { name, description, category, variants } = req.body;
      const variantsWithIds = variants.map((v: any, i: number) => ({
        ...v,
        id: v.id || `variant-${Date.now()}-${i}`,
      }));
      const product = await storage.createProduct({
        name,
        description: description || '',
        category: category || '',
        variants: variantsWithIds,
      });
      res.json(product);
    } catch (error) {
      console.error('Error creating product:', error);
      res.status(500).json({ error: 'Failed to create product' });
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

  return httpServer;
}
