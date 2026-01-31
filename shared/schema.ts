import { pgTable, text, integer, jsonb } from 'drizzle-orm/pg-core';
import { createInsertSchema } from 'drizzle-zod';
import { z } from 'zod';

export const productVariantSchema = z.object({
  id: z.string(),
  sku: z.string(),
  price: z.number(),
  color: z.string().optional(),
  images: z.array(z.string()),
});

export type ProductVariant = z.infer<typeof productVariantSchema>;

export const insertProductVariantSchema = productVariantSchema.omit({ id: true });
export type InsertProductVariant = z.infer<typeof insertProductVariantSchema>;

export const brands = ['Helikon-Tex', '5.11', 'Mystery Ranch', 'Eberlestock', 'Другие'] as const;
export type Brand = typeof brands[number];

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').default(''),
  brand: text('brand').default('Другие'),
  variants: jsonb('variants').$type<ProductVariant[]>().notNull().default([]),
});

export const cartItems = pgTable('cart_items', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull(),
  variantId: text('variant_id').notNull(),
  quantity: integer('quantity').notNull().default(1),
});

export const insertProductSchema = createInsertSchema(products).omit({ id: true });
export const insertCartItemSchema = createInsertSchema(cartItems).omit({ id: true });

export type InsertProduct = z.infer<typeof insertProductSchema>;
export type InsertCartItem = z.infer<typeof insertCartItemSchema>;
export type Product = typeof products.$inferSelect;
export type CartItemRecord = typeof cartItems.$inferSelect;

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface CartItemWithProduct extends CartItem {
  product: Product;
  variant: ProductVariant;
}
