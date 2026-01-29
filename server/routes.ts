import type { Express } from 'express';
import { createServer, type Server } from 'http';
import { storage } from './storage';

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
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

  return httpServer;
}
