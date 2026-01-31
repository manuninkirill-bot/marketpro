const MOYSKLAD_API = 'https://api.moysklad.ru/api/remap/1.2';

interface MoySkladProduct {
  id: string;
  name: string;
  code?: string;
  article?: string;
  salePrices?: Array<{ value: number }>;
}

interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  price: number;
  color?: string;
}

interface CustomerInfo {
  name: string;
  phone: string;
  address?: string;
  comment?: string;
}

export async function checkMoySkladConnection(): Promise<{ connected: boolean; message: string; orgName?: string }> {
  const token = process.env.MOYSKLAD_TOKEN;
  
  if (!token) {
    return { connected: false, message: 'API токен не настроен' };
  }

  try {
    const response = await fetch(`${MOYSKLAD_API}/entity/organization`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.ok) {
      const data = await response.json() as any;
      const orgName = data.rows?.[0]?.name || 'Организация';
      return { connected: true, message: `Подключено к: ${orgName}`, orgName };
    } else if (response.status === 401) {
      return { connected: false, message: 'Неверный токен авторизации' };
    } else {
      return { connected: false, message: `Ошибка API: ${response.status}` };
    }
  } catch (error) {
    console.error('MoySklad connection error:', error);
    return { connected: false, message: 'Ошибка подключения к серверу' };
  }
}

export async function getOrganization(): Promise<string | null> {
  const token = process.env.MOYSKLAD_TOKEN;
  if (!token) return null;

  try {
    const response = await fetch(`${MOYSKLAD_API}/entity/organization`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.ok) {
      const data = await response.json() as any;
      return data.rows?.[0]?.meta?.href || null;
    }
  } catch (error) {
    console.error('Error getting organization:', error);
  }
  return null;
}

export async function getOrCreateCounterparty(customer: CustomerInfo): Promise<string | null> {
  const token = process.env.MOYSKLAD_TOKEN;
  if (!token) return null;

  try {
    const searchResponse = await fetch(
      `${MOYSKLAD_API}/entity/counterparty?filter=phone=${encodeURIComponent(customer.phone)}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (searchResponse.ok) {
      const searchData = await searchResponse.json() as any;
      if (searchData.rows?.length > 0) {
        return searchData.rows[0].meta.href;
      }
    }

    const createResponse = await fetch(`${MOYSKLAD_API}/entity/counterparty`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: customer.name,
        phone: customer.phone,
        actualAddress: customer.address || '',
        description: customer.comment || '',
      }),
    });

    if (createResponse.ok) {
      const created = await createResponse.json() as any;
      return created.meta.href;
    }
  } catch (error) {
    console.error('Error with counterparty:', error);
  }
  return null;
}

export async function findProductBySku(sku: string): Promise<string | null> {
  const token = process.env.MOYSKLAD_TOKEN;
  if (!token) return null;

  try {
    const response = await fetch(
      `${MOYSKLAD_API}/entity/product?filter=article=${encodeURIComponent(sku)}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (response.ok) {
      const data = await response.json() as any;
      if (data.rows?.length > 0) {
        return data.rows[0].meta.href;
      }
    }

    const codeResponse = await fetch(
      `${MOYSKLAD_API}/entity/product?filter=code=${encodeURIComponent(sku)}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (codeResponse.ok) {
      const codeData = await codeResponse.json() as any;
      if (codeData.rows?.length > 0) {
        return codeData.rows[0].meta.href;
      }
    }
  } catch (error) {
    console.error('Error finding product:', error);
  }
  return null;
}

export async function createCustomerOrder(
  customer: CustomerInfo,
  items: OrderItem[]
): Promise<{ success: boolean; orderId?: string; orderNumber?: string; error?: string }> {
  const token = process.env.MOYSKLAD_TOKEN;
  
  if (!token) {
    return { success: false, error: 'API токен не настроен' };
  }

  try {
    const orgHref = await getOrganization();
    if (!orgHref) {
      return { success: false, error: 'Организация не найдена' };
    }

    const counterpartyHref = await getOrCreateCounterparty(customer);
    if (!counterpartyHref) {
      return { success: false, error: 'Ошибка создания контрагента' };
    }

    const positions: any[] = [];
    
    for (const item of items) {
      const productHref = await findProductBySku(item.sku);
      
      if (productHref) {
        positions.push({
          quantity: item.quantity,
          price: item.price * 100,
          assortment: { meta: { href: productHref, type: 'product', mediaType: 'application/json' } },
        });
      } else {
        positions.push({
          quantity: item.quantity,
          price: item.price * 100,
          assortment: {
            meta: {
              type: 'service',
              mediaType: 'application/json',
            },
          },
          name: `${item.productName} (${item.color || ''}) - Арт: ${item.sku}`,
        });
      }
    }

    const orderData = {
      organization: { meta: { href: orgHref, type: 'organization', mediaType: 'application/json' } },
      agent: { meta: { href: counterpartyHref, type: 'counterparty', mediaType: 'application/json' } },
      description: customer.comment || `Заказ из Telegram Mini App`,
      positions: positions,
      shipmentAddress: customer.address || '',
    };

    const response = await fetch(`${MOYSKLAD_API}/entity/customerorder`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(orderData),
    });

    if (response.ok) {
      const order = await response.json() as any;
      console.log('Order created in MoySklad:', order.name);
      return {
        success: true,
        orderId: order.id,
        orderNumber: order.name,
      };
    } else {
      const errorText = await response.text();
      console.error('MoySklad order error:', errorText);
      return { success: false, error: `Ошибка создания заказа: ${response.status}` };
    }
  } catch (error) {
    console.error('Error creating order:', error);
    return { success: false, error: 'Ошибка при создании заказа' };
  }
}

export async function getMoySkladProducts(): Promise<MoySkladProduct[]> {
  const token = process.env.MOYSKLAD_TOKEN;
  if (!token) return [];

  try {
    const products: MoySkladProduct[] = [];
    let offset = 0;
    const limit = 1000;

    while (true) {
      const response = await fetch(
        `${MOYSKLAD_API}/entity/product?limit=${limit}&offset=${offset}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) break;

      const data = await response.json() as any;
      const rows = data.rows || [];
      
      for (const row of rows) {
        products.push({
          id: row.id,
          name: row.name,
          code: row.code,
          article: row.article,
          salePrices: row.salePrices,
        });
      }

      if (rows.length < limit) break;
      offset += limit;
    }

    return products;
  } catch (error) {
    console.error('Error fetching MoySklad products:', error);
    return [];
  }
}

export interface StockItem {
  sku: string;
  name: string;
  stock: number;
}

export async function getStockBySku(): Promise<Map<string, number>> {
  const token = process.env.MOYSKLAD_TOKEN;
  if (!token) return new Map();

  const stockMap = new Map<string, number>();

  try {
    let offset = 0;
    const limit = 1000;

    while (true) {
      const response = await fetch(
        `${MOYSKLAD_API}/report/stock/all?limit=${limit}&offset=${offset}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        console.error('Stock API error:', response.status);
        break;
      }

      const data = await response.json() as any;
      const rows = data.rows || [];

      for (const row of rows) {
        const article = row.article || row.code || '';
        if (article) {
          const currentStock = stockMap.get(article) || 0;
          stockMap.set(article, currentStock + (row.stock || 0));
        }
      }

      if (rows.length < limit) break;
      offset += limit;
    }

    console.log(`Fetched stock for ${stockMap.size} SKUs from MoySklad`);
    return stockMap;
  } catch (error) {
    console.error('Error fetching stock:', error);
    return new Map();
  }
}

export async function getAllStockItems(): Promise<StockItem[]> {
  const token = process.env.MOYSKLAD_TOKEN;
  if (!token) return [];

  const items: StockItem[] = [];

  try {
    let offset = 0;
    const limit = 1000;

    while (true) {
      const response = await fetch(
        `${MOYSKLAD_API}/report/stock/all?limit=${limit}&offset=${offset}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        console.error('Stock API error:', response.status);
        break;
      }

      const data = await response.json() as any;
      const rows = data.rows || [];

      for (const row of rows) {
        const article = row.article || row.code || '';
        if (article) {
          items.push({
            sku: article,
            name: row.name || '',
            stock: row.stock || 0,
          });
        }
      }

      if (rows.length < limit) break;
      offset += limit;
    }

    console.log(`Fetched ${items.length} stock items from MoySklad`);
    return items;
  } catch (error) {
    console.error('Error fetching stock items:', error);
    return [];
  }
}
