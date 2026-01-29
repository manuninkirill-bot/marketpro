import type { Express } from 'express';
import { createServer, type Server } from 'http';
import { storage } from './storage';
import { setupTelegramBot, handleTelegramUpdate } from './telegram-bot';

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

  return httpServer;
}
