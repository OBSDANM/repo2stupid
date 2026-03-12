import { z } from 'zod';
import { insertUserSchema, insertProductSchema, insertCategorySchema, insertReviewSchema, insertVendorSchema, insertDisputeSchema, users, products, categories, orders, walletTransactions, reviews, vendors, disputes } from './schema';

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  unauthorized: z.object({ message: z.string() }),
  internal: z.object({ message: z.string() }),
};

export const api = {
  auth: {
    login: { method: 'POST' as const, path: '/api/auth/login' as const, input: insertUserSchema, responses: { 200: z.custom<typeof users.$inferSelect>(), 401: errorSchemas.unauthorized } },
    register: { method: 'POST' as const, path: '/api/auth/register' as const, input: insertUserSchema, responses: { 201: z.custom<typeof users.$inferSelect>(), 400: errorSchemas.validation } },
    me: { method: 'GET' as const, path: '/api/auth/me' as const, responses: { 200: z.custom<typeof users.$inferSelect>(), 401: errorSchemas.unauthorized } },
    logout: { method: 'POST' as const, path: '/api/auth/logout' as const, responses: { 200: z.object({ message: z.string() }) } }
  },
  products: {
    list: { method: 'GET' as const, path: '/api/products' as const, responses: { 200: z.array(z.custom<any>()) } },
    get: { method: 'GET' as const, path: '/api/products/:slug' as const, responses: { 200: z.custom<any>(), 404: errorSchemas.notFound } }
  },
  categories: {
    list: { method: 'GET' as const, path: '/api/categories' as const, responses: { 200: z.array(z.custom<typeof categories.$inferSelect>()) } }
  },
  vendors: {
    list: { method: 'GET' as const, path: '/api/vendors' as const, responses: { 200: z.array(z.custom<any>()) } },
    get: { method: 'GET' as const, path: '/api/vendors/:id' as const, responses: { 200: z.custom<any>(), 404: errorSchemas.notFound } }
  },
  orders: {
    create: {
      method: 'POST' as const, path: '/api/orders' as const,
      input: z.object({ shippingAddress: z.string(), shippingMethod: z.string(), items: z.array(z.object({ productId: z.number(), quantity: z.number().min(1) })) }),
      responses: { 201: z.custom<typeof orders.$inferSelect>(), 400: errorSchemas.validation, 402: z.object({ message: z.string() }) }
    },
    myOrders: { method: 'GET' as const, path: '/api/orders/me' as const, responses: { 200: z.array(z.custom<any>()), 401: errorSchemas.unauthorized } },
    get: { method: 'GET' as const, path: '/api/orders/:orderId' as const, responses: { 200: z.custom<any>(), 404: errorSchemas.notFound } }
  },
  disputes: {
    create: {
      method: 'POST' as const, path: '/api/disputes' as const,
      input: z.object({ orderId: z.number().optional(), title: z.string(), description: z.string() }),
      responses: { 201: z.custom<typeof disputes.$inferSelect>() }
    },
    myDisputes: { method: 'GET' as const, path: '/api/disputes/me' as const, responses: { 200: z.array(z.custom<any>()) } }
  },
  wallet: {
    history: { method: 'GET' as const, path: '/api/wallet/history' as const, responses: { 200: z.array(z.custom<typeof walletTransactions.$inferSelect>()) } }
  },
  vip: {
    subscribe: {
      method: 'POST' as const, path: '/api/vip/subscribe' as const,
      input: z.object({ plan: z.enum(['monthly', 'quarterly', 'annual']) }),
      responses: { 200: z.custom<any>() }
    }
  },
  reviews: {
    create: {
      method: 'POST' as const, path: '/api/reviews' as const,
      input: insertReviewSchema.omit({ userId: true }),
      responses: { 201: z.custom<typeof reviews.$inferSelect>() }
    }
  },
  vendor: {
    dashboard: { method: 'GET' as const, path: '/api/vendor/dashboard' as const, responses: { 200: z.custom<any>() } },
    products: { method: 'GET' as const, path: '/api/vendor/products' as const, responses: { 200: z.array(z.custom<any>()) } },
    orders: { method: 'GET' as const, path: '/api/vendor/orders' as const, responses: { 200: z.array(z.custom<any>()) } },
    updateOrder: {
      method: 'PUT' as const, path: '/api/vendor/orders/:id' as const,
      input: z.object({ status: z.string(), trackingNumber: z.string().optional() }),
      responses: { 200: z.custom<any>() }
    },
    createProduct: {
      method: 'POST' as const, path: '/api/vendor/products' as const,
      input: insertProductSchema,
      responses: { 201: z.custom<any>() }
    },
    updateProduct: {
      method: 'PUT' as const, path: '/api/vendor/products/:id' as const,
      input: insertProductSchema.partial(),
      responses: { 200: z.custom<any>() }
    }
  },
  admin: {
    dashboard: { method: 'GET' as const, path: '/api/admin/dashboard' as const, responses: { 200: z.custom<any>() } },
    users: { method: 'GET' as const, path: '/api/admin/users' as const, responses: { 200: z.array(z.custom<typeof users.$inferSelect>()) } },
    updateWallet: {
      method: 'POST' as const, path: '/api/admin/users/:userId/wallet' as const,
      input: z.object({ amount: z.number().min(1), type: z.enum(['credit', 'debit']), description: z.string() }),
      responses: { 200: z.custom<typeof users.$inferSelect>(), 400: errorSchemas.validation, 404: errorSchemas.notFound }
    },
    updateUserRole: {
      method: 'PUT' as const, path: '/api/admin/users/:userId/role' as const,
      input: z.object({ role: z.string(), isVip: z.boolean().optional() }),
      responses: { 200: z.custom<any>() }
    },
    vendors: {
      list: { method: 'GET' as const, path: '/api/admin/vendors' as const, responses: { 200: z.array(z.custom<any>()) } },
      create: {
        method: 'POST' as const, path: '/api/admin/vendors' as const,
        input: insertVendorSchema,
        responses: { 201: z.custom<any>() }
      },
      update: {
        method: 'PUT' as const, path: '/api/admin/vendors/:id' as const,
        input: insertVendorSchema.partial(),
        responses: { 200: z.custom<any>() }
      },
      updateWallet: {
        method: 'POST' as const, path: '/api/admin/vendors/:id/wallet' as const,
        input: z.object({ amount: z.number().min(1), type: z.enum(['credit', 'debit']), description: z.string() }),
        responses: { 200: z.custom<any>() }
      }
    },
    products: {
      create: { method: 'POST' as const, path: '/api/admin/products' as const, input: insertProductSchema, responses: { 201: z.custom<typeof products.$inferSelect>() } },
      update: { method: 'PUT' as const, path: '/api/admin/products/:id' as const, input: insertProductSchema.partial(), responses: { 200: z.custom<typeof products.$inferSelect>() } },
      delete: { method: 'DELETE' as const, path: '/api/admin/products/:id' as const, responses: { 204: z.void() } }
    },
    categories: {
      create: { method: 'POST' as const, path: '/api/admin/categories' as const, input: insertCategorySchema, responses: { 201: z.custom<typeof categories.$inferSelect>() } },
      delete: { method: 'DELETE' as const, path: '/api/admin/categories/:id' as const, responses: { 204: z.void() } }
    },
    orders: {
      list: { method: 'GET' as const, path: '/api/admin/orders' as const, responses: { 200: z.array(z.custom<any>()) } },
      update: { method: 'PUT' as const, path: '/api/admin/orders/:id' as const, input: z.object({ status: z.string(), trackingNumber: z.string().optional() }), responses: { 200: z.custom<any>() } }
    },
    disputes: {
      list: { method: 'GET' as const, path: '/api/admin/disputes' as const, responses: { 200: z.array(z.custom<any>()) } },
      update: {
        method: 'PUT' as const, path: '/api/admin/disputes/:id' as const,
        input: z.object({ status: z.string(), adminNote: z.string().optional() }),
        responses: { 200: z.custom<any>() }
      }
    },
    vip: {
      grant: {
        method: 'POST' as const, path: '/api/admin/users/:userId/vip' as const,
        input: z.object({ durationDays: z.number() }),
        responses: { 200: z.custom<any>() }
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) url = url.replace(`:${key}`, String(value));
    });
  }
  return url;
}
