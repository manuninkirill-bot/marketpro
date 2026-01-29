import type { Product, ProductVariant } from '@shared/schema';

const GITHUB_REPO = 'manuninkirill-bot/market';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com';
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes cache to avoid rate limits

interface CachedData {
  products: Product[];
  timestamp: number;
}

export interface IStorage {
  getProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  refreshProducts(): Promise<Product[]>;
}

async function fetchGitHubAPI(path: string): Promise<any> {
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    headers: {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'TacStore-App',
    },
  });
  
  if (response.status === 403) {
    console.warn('GitHub API Rate limit exceeded, using recursive fallback if possible');
    throw new Error('RATE_LIMIT');
  }
  
  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
  }
  
  return response.json();
}

async function fetchRawFile(path: string): Promise<string> {
  const url = `${GITHUB_RAW_BASE}/${GITHUB_REPO}/main/${encodeURIComponent(path).replace(/%2F/g, '/')}`;
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch raw file: ${response.status}`);
  }
  
  return response.text();
}

function parseDescriptionFile(content: string): { description: string; variants: Array<{ sku: string; price: number; color?: string }> } {
  const lines = content.split('\n');
  const descriptionLines: string[] = [];
  const variants: Array<{ sku: string; price: number; color?: string }> = [];
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    const variantMatch = trimmedLine.match(/Артикул:\s*(\S+)\s*цена\s*(\d+)\s*рублей?\s*(?:Цвет:\s*(.+))?/i);
    if (variantMatch) {
      variants.push({
        sku: variantMatch[1],
        price: parseInt(variantMatch[2], 10),
        color: variantMatch[3]?.trim(),
      });
      continue;
    }
    if (trimmedLine.startsWith('#') || trimmedLine === '') continue;
    if (trimmedLine.toLowerCase() === 'комплектация') continue;
    descriptionLines.push(trimmedLine);
  }
  
  return {
    description: descriptionLines.join('\n').trim(),
    variants,
  };
}

function getImageUrl(productFolder: string, variantFolder: string, imageName: string): string {
  const path = `${productFolder}/${variantFolder}/${imageName}`;
  return `${GITHUB_RAW_BASE}/${GITHUB_REPO}/main/${encodeURIComponent(path).replace(/%2F/g, '/')}`;
}

export class MemStorage implements IStorage {
  private cache: CachedData | null = null;
  private fetchPromise: Promise<Product[]> | null = null;

  async getProducts(): Promise<Product[]> {
    if (this.cache && (Date.now() - this.cache.timestamp < CACHE_TTL)) {
      return this.cache.products;
    }
    return this.refreshProducts();
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const products = await this.getProducts();
    return products.find((p) => p.id === id);
  }

  async refreshProducts(): Promise<Product[]> {
    if (this.fetchPromise) return this.fetchPromise;
    this.fetchPromise = this.fetchProductsFromGitHub();
    try {
      const products = await this.fetchPromise;
      if (products.length > 0) {
        this.cache = { products, timestamp: Date.now() };
      }
      return products;
    } catch (e) {
      if (this.cache) return this.cache.products;
      throw e;
    } finally {
      this.fetchPromise = null;
    }
  }

  private async fetchProductsFromGitHub(): Promise<Product[]> {
    try {
      console.log('Fetching products using tree API to save rate limit...');
      // Tree API with recursive=1 allows getting everything in one go
      const treeData = await fetchGitHubAPI(`/repos/${GITHUB_REPO}/git/trees/main?recursive=1`);
      const tree = treeData.tree as any[];

      const productMap = new Map<string, { description: string, variants: Map<string, ProductVariant> }>();
      
      // Step 1: Identify product folders (top-level directories)
      const topLevelDirs = tree.filter(item => item.type === 'tree' && !item.path.includes('/'));
      
      for (const dir of topLevelDirs) {
        productMap.set(dir.path, { description: '', variants: new Map() });
      }

      // Step 2: Fill in descriptions and image references
      for (const item of tree) {
        const parts = item.path.split('/');
        const productFolder = parts[0];
        
        if (!productMap.has(productFolder)) continue;
        const pData = productMap.get(productFolder)!;

        // Description file
        if (item.type === 'blob' && item.path.endsWith('description_ru.txt')) {
          try {
            const content = await fetchRawFile(item.path);
            const parsed = parseDescriptionFile(content);
            pData.description = parsed.description;
            // Pre-fill variants from description
            for (const v of parsed.variants) {
              pData.variants.set(v.sku, {
                id: v.sku,
                sku: v.sku,
                price: v.price,
                color: v.color,
                images: []
              });
            }
          } catch (e) {
            console.error(`Error parsing description for ${productFolder}:`, e);
          }
        }

        // Image files in variant folders
        if (item.type === 'blob' && parts.length === 3 && /\.(webp|jpg|jpeg|png)$/i.test(item.path)) {
          const variantSku = parts[1].trim();
          const imageName = parts[2];
          
          let variant = pData.variants.get(variantSku);
          if (!variant) {
            // Create variant if folder exists but not in description
            variant = { id: variantSku, sku: variantSku, price: 0, images: [] };
            pData.variants.set(variantSku, variant);
          }
          
          const imageUrl = `${GITHUB_RAW_BASE}/${GITHUB_REPO}/main/${encodeURIComponent(item.path).replace(/%2F/g, '/')}`;
          variant.images.push(imageUrl);
        }
      }

      const products: Product[] = [];
      for (const [name, data] of productMap.entries()) {
        const variantsArr = Array.from(data.variants.values()).filter(v => v.price > 0 || v.images.length > 0);
        if (variantsArr.length > 0) {
          products.push({
            id: Buffer.from(name).toString('base64').replace(/[+/=]/g, ''),
            name: name,
            description: data.description,
            variants: variantsArr
          });
        }
      }

      console.log(`Successfully loaded ${products.length} products via tree API`);
      return products;
    } catch (error) {
      console.error('Failed to fetch from GitHub tree:', error);
      return this.cache?.products || [];
    }
  }
}

export const storage = new MemStorage();
