import type { Product, ProductVariant } from '@shared/schema';
import * as fs from 'fs';
import * as path from 'path';

const GITHUB_REPO = 'manuninkirill-bot/market';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com';
const CACHE_TTL = 60 * 60 * 1000; // 60 minutes cache
const PRODUCTS_DATA_FILE = path.join(process.cwd(), 'data', 'products.json');

interface CachedData {
  products: Product[];
  timestamp: number;
}

function loadSavedProducts(): Map<string, Product> {
  try {
    if (fs.existsSync(PRODUCTS_DATA_FILE)) {
      const data = JSON.parse(fs.readFileSync(PRODUCTS_DATA_FILE, 'utf-8'));
      return new Map(Object.entries(data));
    }
  } catch (e) {
    console.warn('Failed to load saved products:', e);
  }
  return new Map();
}

function saveProductsToFile(products: Map<string, Product>) {
  try {
    const dir = path.dirname(PRODUCTS_DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const obj = Object.fromEntries(products);
    fs.writeFileSync(PRODUCTS_DATA_FILE, JSON.stringify(obj, null, 2));
  } catch (e) {
    console.warn('Failed to save products:', e);
  }
}

export interface IStorage {
  getProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  refreshProducts(): Promise<Product[]>;
  updateProduct(id: string, data: Partial<Product>): Promise<Product | undefined>;
  deleteProduct(id: string): Promise<boolean>;
  createProduct(data: Omit<Product, 'id'>): Promise<Product>;
}

// Hardcoded data as ultimate fallback when GitHub API is completely blocked
const FALLBACK_PRODUCTS: Product[] = [
  {
    id: "kobura-vstavka-helikon",
    name: "Кобура вставка внутренняя Helikon",
    description: "Helikon RAT WAIST PACK вместит больше вещей и поможет их лучше организовать. Тактическая сумка спроектирована так, чтобы компактно располагать необходимое оборудование и сливаться с городскими условиями.",
    category: "Кобуры",
    variants: [
      { id: "1998183116", sku: "1998183116", price: 5854, color: "Coyote", images: ["https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%9A%D0%BE%D0%B1%D1%83%D1%80%D0%B0%20%D0%B2%D1%81%D1%82%D0%B0%D0%B2%D0%BA%D0%B0%20%D0%B2%D0%BD%D1%83%D1%82%D1%80%D0%B5%D0%BD%D0%BD%D1%8F%D1%8F%20Helikon/%201998183116/6705447718.webp"] }
    ]
  },
  {
    id: "remen-helikon-inner-belt",
    name: "Ремень тактический внутренний Helikon Inner Belt S M Black",
    description: "Внутренний ремень Helikon-Tex Inner Belt S/M Black. Предназначен для использования совместно с внешними тактическими ремнями.",
    category: "Аксессуары",
    variants: [
      { id: "1998183209", sku: "1998183209", price: 2500, color: "Black", images: [] }
    ]
  },
  {
    id: "sumka-eberlestock-bando-bag",
    name: "Сумка кобура тактическая поясная Eberlestock Bando Bag Standart Grey",
    description: "Тактическая поясная сумка Eberlestock Bando Bag Standard Grey. Компактная сумка для скрытого ношения пистолета с быстрым доступом.",
    category: "CCW сумки",
    variants: [
      { id: "6867558293", sku: "6867558293", price: 8500, color: "Grey", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D0%BA%D0%BE%D0%B1%D1%83%D1%80%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Eberlestock%20Bando%20Bag%20Standart%20Grey/6867558293.webp",
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D0%BA%D0%BE%D0%B1%D1%83%D1%80%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Eberlestock%20Bando%20Bag%20Standart%20Grey/6867558303.webp",
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D0%BA%D0%BE%D0%B1%D1%83%D1%80%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Eberlestock%20Bando%20Bag%20Standart%20Grey/6867558304.webp"
      ] }
    ]
  },
  {
    id: "sumka-helikon-rat-ccw-coyote",
    name: "Сумка тактическая для пистолета Helikon-Tex Waist Bag RAT CCW Coyote",
    description: "Тактическая поясная сумка Helikon-Tex Waist Bag RAT Concealed Carry. Предназначена для скрытого ношения пистолета с быстрым доступом.",
    category: "CCW сумки",
    variants: [
      { id: "6929345997", sku: "6929345997", price: 7200, color: "Coyote", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%B4%D0%BB%D1%8F%20%D0%BF%D0%B8%D1%81%D1%82%D0%BE%D0%BB%D0%B5%D1%82%D0%B0%20Helikon-Tex%20Waist%20Bag%20RAT%20CCW%20Coyote/6929345997.webp",
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%B4%D0%BB%D1%8F%20%D0%BF%D0%B8%D1%81%D1%82%D0%BE%D0%BB%D0%B5%D1%82%D0%B0%20Helikon-Tex%20Waist%20Bag%20RAT%20CCW%20Coyote/6929346001.webp",
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%B4%D0%BB%D1%8F%20%D0%BF%D0%B8%D1%81%D1%82%D0%BE%D0%BB%D0%B5%D1%82%D0%B0%20Helikon-Tex%20Waist%20Bag%20RAT%20CCW%20Coyote/6929346003.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2027877815",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2027877815)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2027877815", sku: "2027877815", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877815/7696470816.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2027877897",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2027877897)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2027877897", sku: "2027877897", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877897/7091366794.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2027877950",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2027877950)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2027877950", sku: "2027877950", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877950/6603111911.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2027877787",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2027877787)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2027877787", sku: "2027877787", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877815/7696470816.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2027877915",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2027877915)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2027877915", sku: "2027877915", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877815/7696470816.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2027877929",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2027877929)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2027877929", sku: "2027877929", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877815/7696470816.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2029880529",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2029880529)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2029880529", sku: "2029880529", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877815/7696470816.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2029880630",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2029880630)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2029880630", sku: "2029880630", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877815/7696470816.webp"
      ] }
    ]
  },
  {
    id: "bandicoot-2482636882",
    category: "Сумки",
    name: "Сумка Helikon-Tex Bandicoot Black (арт. 2482636882)",
    description: "Компактная тактическая поясная сумка Helikon-Tex Bandicoot. Идеальна для повседневного использования и скрытого ношения.",
    variants: [
      { id: "2482636882", sku: "2482636882", price: 4500, color: "Black", images: [
        "https://raw.githubusercontent.com/manuninkirill-bot/market/main/%D0%A1%D1%83%D0%BC%D0%BA%D0%B0%20%D1%82%D0%B0%D0%BA%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B0%D1%8F%20%D0%BF%D0%BE%D1%8F%D1%81%D0%BD%D0%B0%D1%8F%20Helikon-Tex%20Bandicoot%20Black/2027877815/7696470816.webp"
      ] }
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
  private savedProducts: Map<string, Product> = loadSavedProducts();

  private mergeWithSaved(products: Product[]): Product[] {
    const result: Product[] = [];
    const usedIds = new Set<string>();
    
    for (const product of products) {
      const saved = this.savedProducts.get(product.id);
      if (saved) {
        result.push(saved);
      } else {
        result.push(product);
      }
      usedIds.add(product.id);
    }
    
    for (const [id, product] of Array.from(this.savedProducts.entries())) {
      if (!usedIds.has(id)) {
        result.push(product);
      }
    }
    
    return result;
  }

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
        const merged = this.mergeWithSaved(products);
        this.cache = { products: merged, timestamp: Date.now() };
        return merged;
      } else if (!this.cache) {
        const merged = this.mergeWithSaved(FALLBACK_PRODUCTS);
        return merged;
      }
      return this.cache.products;
    } catch (e) {
      console.warn('Refresh failed, using cache or fallback');
      const fallback = this.cache?.products || FALLBACK_PRODUCTS;
      return this.mergeWithSaved(fallback);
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
              const existing = pData.variants.get(v.sku);
              if (existing) {
                // Update existing variant with price/color but keep images
                existing.price = v.price;
                existing.color = v.color;
              } else {
                pData.variants.set(v.sku, { id: v.sku, sku: v.sku, price: v.price, color: v.color, images: [] });
              }
            }
          } catch {}
        }

        // Images in SKU subfolders: ProductFolder/SKU/image.webp
        if (item.type === 'blob' && parts.length === 3 && /\.(webp|jpg|jpeg|png)$/i.test(item.path)) {
          const variantSku = parts[1].trim();
          let variant = pData.variants.get(variantSku);
          if (!variant) {
            variant = { id: variantSku, sku: variantSku, price: 0, images: [] };
            pData.variants.set(variantSku, variant);
          }
          const imageUrl = `${GITHUB_RAW_BASE}/${GITHUB_REPO}/main/${encodeURIComponent(item.path).replace(/%2F/g, '/')}`;
          variant.images.push(imageUrl);
        }
        
        // Images directly in product folder: ProductFolder/image.webp (shared across all variants)
        if (item.type === 'blob' && parts.length === 2 && /\.(webp|jpg|jpeg|png)$/i.test(item.path)) {
          const imageUrl = `${GITHUB_RAW_BASE}/${GITHUB_REPO}/main/${encodeURIComponent(item.path).replace(/%2F/g, '/')}`;
          // Store shared images temporarily
          if (!pData.sharedImages) {
            (pData as any).sharedImages = [];
          }
          (pData as any).sharedImages.push(imageUrl);
        }
      }

      const products: Product[] = [];
      for (const [name, data] of Array.from(productMap.entries())) {
        const sharedImages = (data as any).sharedImages || [];
        let variantsArr = Array.from(data.variants.values());
        
        // Add shared images to all variants that have no images
        for (const v of variantsArr) {
          if (v.images.length === 0 && sharedImages.length > 0) {
            v.images = [...sharedImages];
          }
        }
        
        // If no variants but has shared images, create a default variant
        if (variantsArr.length === 0 && sharedImages.length > 0) {
          variantsArr = [{ id: 'default', sku: 'default', price: 0, images: sharedImages }];
        }
        
        const filteredVariants = variantsArr.filter((v: ProductVariant) => v.price > 0 || v.images.length > 0);
        if (filteredVariants.length > 0) {
          products.push({
            id: Buffer.from(name).toString('base64').replace(/[+/=]/g, ''),
            name: name,
            description: data.description,
            category: '',
            variants: filteredVariants as ProductVariant[]
          });
        }
      }
      return products;
    } catch (error) {
      console.error('GitHub fetch failed:', error);
      throw error;
    }
  }

  async updateProduct(id: string, data: Partial<Product>): Promise<Product | undefined> {
    if (!this.cache) await this.getProducts();
    const products = this.cache?.products || [];
    const index = products.findIndex(p => p.id === id);
    if (index === -1) return undefined;
    
    const updated = { ...products[index], ...data, id };
    products[index] = updated;
    this.cache = { products, timestamp: Date.now() };
    
    this.savedProducts.set(id, updated);
    saveProductsToFile(this.savedProducts);
    
    return updated;
  }

  async deleteProduct(id: string): Promise<boolean> {
    if (!this.cache) await this.getProducts();
    const products = this.cache?.products || [];
    const index = products.findIndex(p => p.id === id);
    if (index === -1) return false;
    
    products.splice(index, 1);
    this.cache = { products, timestamp: Date.now() };
    
    this.savedProducts.delete(id);
    saveProductsToFile(this.savedProducts);
    
    return true;
  }

  async createProduct(data: Omit<Product, 'id'>): Promise<Product> {
    if (!this.cache) await this.getProducts();
    const products = this.cache?.products || [];
    
    const id = `admin-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newProduct: Product = { ...data, id } as Product;
    products.push(newProduct);
    this.cache = { products, timestamp: Date.now() };
    
    this.savedProducts.set(id, newProduct);
    saveProductsToFile(this.savedProducts);
    
    return newProduct;
  }
}

export const storage = new MemStorage();
