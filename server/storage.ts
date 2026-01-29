import type { Product, ProductVariant } from '@shared/schema';

const GITHUB_REPO = 'manuninkirill-bot/market';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com';
const CACHE_TTL = 60 * 60 * 1000; // 60 minutes cache

interface CachedData {
  products: Product[];
  timestamp: number;
}

export interface IStorage {
  getProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  refreshProducts(): Promise<Product[]>;
}

// Hardcoded data as ultimate fallback when GitHub API is completely blocked
const FALLBACK_PRODUCTS: Product[] = [
  {
    id: "0KDQvtCx0YPRgNCwINCy0YHRgtCw0LLQutCwINCy0L3Rg9GC0YDQtdC90L3Rj9GPIEhlbGlrb24",
    name: "Кобура вставка внутренняя Helikon",
    description: "Helikon RAT WAIST PACK вместит больше вещей и поможет их лучше организовать. Тактическая сумка спроектирована так, чтобы компактно располагать необходимое оборудование и сливаться с городскими условиями.",
    variants: [
      { id: "1998183116", sku: "1998183116", price: 5854, color: "Coyote", images: ["https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%9A%D0%BE%D0%B1%D1%83%D1%80%D0%B0%20%D0%B2%D1%81%D1%82%D0%B0%D0%B2%D0%BA%D0%B0%20%D0%B2%D0%BD%D1%83%D1%82%D1%80%D0%B5%D0%BD%D0%BD%D1%8F%D1%8F%20Helikon/%201998183116/6705447718.webp"] }
    ]
  },
  {
    id: "0KDQtdC90YDRjCDRgtCw0LrRgtC40YfQtdGB0LrQuNC5INCy0L3Rg9GC0YDQtdC90L3QuNC5IEhlbGlrb24gSW5uZXIgQmVsdCBTIE0gQmxhY2s",
    name: "Ремень тактический внутренний Helikon Inner Belt S M Black",
    description: "Внутренний ремень Helikon-Tex Inner Belt S/M Black. Предназначен для использования совместно с внешними тактическими ремнями.",
    variants: [
      { id: "1998183209", sku: "1998183209", price: 2500, color: "Black", images: [] }
    ]
  }
];

async function fetchGitHubAPI(path: string): Promise<any> {
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    headers: {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'TacStore-App',
    },
  });
  
  if (response.status === 403) {
    throw new Error('RATE_LIMIT');
  }
  
  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.status}`);
  }
  
  return response.json();
}

async function fetchRawFile(path: string): Promise<string> {
  const url = `${GITHUB_RAW_BASE}/${GITHUB_REPO}/main/${encodeURIComponent(path).replace(/%2F/g, '/')}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Raw file error: ${response.status}`);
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
    descriptionLines.push(trimmedLine);
  }
  
  return { description: descriptionLines.join('\n').trim(), variants };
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
      } else if (!this.cache) {
        // Ultimate fallback if nothing loaded yet and GitHub fails
        return FALLBACK_PRODUCTS;
      }
      return products;
    } catch (e) {
      console.warn('Refresh failed, using cache or fallback');
      return this.cache?.products || FALLBACK_PRODUCTS;
    } finally {
      this.fetchPromise = null;
    }
  }

  private async fetchProductsFromGitHub(): Promise<Product[]> {
    try {
      console.log('Fetching GitHub tree...');
      const treeData = await fetchGitHubAPI(`/repos/${GITHUB_REPO}/git/trees/main?recursive=1`);
      const tree = treeData.tree as any[];

      const productMap = new Map<string, { description: string, variants: Map<string, ProductVariant> }>();
      const topLevelDirs = tree.filter(item => item.type === 'tree' && !item.path.includes('/'));
      
      for (const dir of topLevelDirs) {
        productMap.set(dir.path, { description: '', variants: new Map() });
      }

      for (const item of tree) {
        const parts = item.path.split('/');
        const productFolder = parts[0];
        if (!productMap.has(productFolder)) continue;
        const pData = productMap.get(productFolder)!;

        if (item.type === 'blob' && item.path.endsWith('description_ru.txt')) {
          try {
            const content = await fetchRawFile(item.path);
            const parsed = parseDescriptionFile(content);
            pData.description = parsed.description;
            for (const v of parsed.variants) {
              pData.variants.set(v.sku, { id: v.sku, sku: v.sku, price: v.price, color: v.color, images: [] });
            }
          } catch {}
        }

        if (item.type === 'blob' && parts.length === 3 && /\.(webp|jpg|jpeg|png)$/i.test(item.path)) {
          const variantSku = parts[1].trim();
          let variant = pData.variants.get(variantSku);
          if (!variant) {
            variant = { id: variantSku, sku: variantSku, price: 0, images: [] };
            pData.variants.set(variantSku, variant);
          }
          variant.images.push(`${GITHUB_RAW_BASE}/${GITHUB_REPO}/main/${encodeURIComponent(item.path).replace(/%2F/g, '/')}`);
        }
      }

      const products: Product[] = [];
      for (const [name, data] of Array.from(productMap.entries())) {
        const variantsArr = Array.from(data.variants.values()).filter((v: ProductVariant) => v.price > 0 || v.images.length > 0);
        if (variantsArr.length > 0) {
          products.push({
            id: Buffer.from(name).toString('base64').replace(/[+/=]/g, ''),
            name: name,
            description: data.description,
            variants: variantsArr as ProductVariant[]
          });
        }
      }
      return products;
    } catch (error) {
      console.error('GitHub fetch failed:', error);
      throw error;
    }
  }
}

export const storage = new MemStorage();
