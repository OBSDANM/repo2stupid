import { db, pool } from "./db";
import { 
  users, products, categories, orders, orderItems, walletTransactions, reviews,
  vendors, disputes, vipSubscriptions, featuredListings, disputeMessages, orderMessages, vendorAdminMessages,
  withdrawalRequests, depositRequests, vendorApplications, siteConfig, communityMessages, announcementSlides,
  homeSections,
  type InsertUser, type InsertProduct, type InsertCategory, type InsertOrder,
  type InsertVendor, type InsertDispute, type InsertFeaturedListing, type InsertHomeSection
} from "@shared/schema";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { eq, desc, and, asc, sql, lt, isNull, inArray } from "drizzle-orm";

const PostgresStore = connectPg(session);

export class DatabaseStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresStore({ pool, createTableIfMissing: true });
  }

  // ─── Users ────────────────────────────────────────────────────────────────
  async getUser(id: number) {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }
  async getUserByUsername(username: string) {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }
  async createUser(user: InsertUser & { role?: string; walletBalance?: number }) {
    const [newUser] = await db.insert(users).values(user as any).returning();
    return newUser;
  }
  async updateUserWallet(id: number, amount: number) {
    const user = await this.getUser(id);
    if (!user) throw new Error("User not found");
    const [updated] = await db.update(users)
      .set({ walletBalance: user.walletBalance + amount })
      .where(eq(users.id, id)).returning();
    return updated;
  }
  async updateUserRole(id: number, role: string) {
    const [updated] = await db.update(users).set({ role }).where(eq(users.id, id)).returning();
    return updated;
  }
  async updateUserVip(id: number, isVip: boolean, vipExpiresAt: Date | null) {
    const [updated] = await db.update(users).set({ isVip, vipExpiresAt }).where(eq(users.id, id)).returning();
    return updated;
  }
  async getAllUsers() {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }
  async deleteUser(id: number) {
    // --- Step 1: Nullify admin references (nullable columns) ---
    await db.update(walletTransactions).set({ adminId: null }).where(eq(walletTransactions.adminId, id));
    await db.update(depositRequests).set({ adminId: null }).where(eq(depositRequests.adminId, id));
    await db.update(vendorApplications).set({ adminId: null }).where(eq(vendorApplications.adminId, id));

    // --- Step 2: If user is a vendor, cascade through vendor-owned data ---
    const [vendor] = await db.select().from(vendors).where(eq(vendors.userId, id));
    if (vendor) {
      // Get all products by this vendor
      const vendorProducts = await db.select({ id: products.id }).from(products).where(eq(products.vendorId, vendor.id));
      const productIds = vendorProducts.map(p => p.id);

      if (productIds.length > 0) {
        // Delete reviews for vendor's products
        await db.delete(reviews).where(inArray(reviews.productId, productIds));
        // Delete featured listings for vendor's products
        await db.delete(featuredListings).where(inArray(featuredListings.productId, productIds));
        // Find orders that contain vendor's products (via orderItems) so we can clean disputes/messages
        const itemsForProducts = await db.select({ orderId: orderItems.orderId }).from(orderItems).where(inArray(orderItems.productId, productIds));
        const orderIdsFromProducts = [...new Set(itemsForProducts.map(i => i.orderId))];
        if (orderIdsFromProducts.length > 0) {
          // Delete dispute messages for disputes on those orders
          const productDisputes = await db.select({ id: disputes.id }).from(disputes).where(inArray(disputes.orderId, orderIdsFromProducts));
          const productDisputeIds = productDisputes.map(d => d.id);
          if (productDisputeIds.length > 0) {
            await db.delete(disputeMessages).where(inArray(disputeMessages.disputeId, productDisputeIds));
            await db.delete(disputes).where(inArray(disputes.id, productDisputeIds));
          }
          await db.delete(orderMessages).where(inArray(orderMessages.orderId, orderIdsFromProducts));
        }
        // Delete order items referencing vendor's products
        await db.delete(orderItems).where(inArray(orderItems.productId, productIds));
        // Delete the products themselves
        await db.delete(products).where(inArray(products.id, productIds));
      }

      // Delete remaining vendor-scoped data
      await db.delete(featuredListings).where(eq(featuredListings.vendorId, vendor.id));
      await db.delete(orderItems).where(eq(orderItems.vendorId, vendor.id));
      await db.delete(vendorAdminMessages).where(eq(vendorAdminMessages.vendorId, vendor.id));
      await db.delete(withdrawalRequests).where(eq(withdrawalRequests.vendorId, vendor.id));
      await db.delete(vendors).where(eq(vendors.id, vendor.id));
    }

    // --- Step 3: Clean up the user's own orders and related data ---
    const userOrders = await db.select({ id: orders.id }).from(orders).where(eq(orders.userId, id));
    const userOrderIds = userOrders.map(o => o.id);
    if (userOrderIds.length > 0) {
      const orderDisputes = await db.select({ id: disputes.id }).from(disputes).where(inArray(disputes.orderId, userOrderIds));
      const orderDisputeIds = orderDisputes.map(d => d.id);
      if (orderDisputeIds.length > 0) {
        await db.delete(disputeMessages).where(inArray(disputeMessages.disputeId, orderDisputeIds));
        await db.delete(disputes).where(inArray(disputes.id, orderDisputeIds));
      }
      await db.delete(orderMessages).where(inArray(orderMessages.orderId, userOrderIds));
      await db.delete(orderItems).where(inArray(orderItems.orderId, userOrderIds));
      await db.delete(orders).where(inArray(orders.id, userOrderIds));
    }

    // --- Step 4: Clean up remaining user-scoped records ---
    await db.delete(disputeMessages).where(eq(disputeMessages.userId, id));
    await db.delete(disputes).where(eq(disputes.userId, id));
    await db.delete(orderMessages).where(eq(orderMessages.userId, id));
    await db.delete(vendorAdminMessages).where(eq(vendorAdminMessages.userId, id));
    await db.delete(depositRequests).where(eq(depositRequests.userId, id));
    await db.delete(walletTransactions).where(eq(walletTransactions.userId, id));
    await db.delete(reviews).where(eq(reviews.userId, id));
    await db.delete(vipSubscriptions).where(eq(vipSubscriptions.userId, id));
    await db.delete(vendorApplications).where(eq(vendorApplications.userId, id));

    // --- Step 5: Finally delete the user ---
    await db.delete(users).where(eq(users.id, id));
  }
  async updateUsername(id: number, username: string) {
    const [updated] = await db.update(users).set({ username }).where(eq(users.id, id)).returning();
    return updated;
  }
  async updatePassword(id: number, hashedPassword: string) {
    const [updated] = await db.update(users).set({ password: hashedPassword }).where(eq(users.id, id)).returning();
    return updated;
  }
  async removeVip(userId: number) {
    const [updated] = await db.update(users).set({ isVip: false, vipExpiresAt: null }).where(eq(users.id, userId)).returning();
    return updated;
  }

  // ─── Products ─────────────────────────────────────────────────────────────
  async getProducts() {
    return await db.query.products.findMany({ where: (p, { isNull }) => isNull(p.deletedAt), with: { category: true, vendor: { with: { user: true } } }, orderBy: [desc(products.createdAt)] });
  }
  async getProductById(id: number) {
    return await db.query.products.findFirst({ where: eq(products.id, id), with: { category: true, vendor: { with: { user: true } } } });
  }
  async getProductBySlug(slug: string) {
    return await db.query.products.findFirst({ where: (p, { and, isNull, eq }) => and(eq(p.slug, slug), isNull(p.deletedAt)), with: { category: true, vendor: { with: { user: true } }, reviews: true } });
  }
  async createProduct(product: InsertProduct) {
    const [p] = await db.insert(products).values(product as any).returning();
    return p;
  }
  async updateProduct(id: number, product: Partial<InsertProduct>) {
    const [p] = await db.update(products).set(product as any).where(eq(products.id, id)).returning();
    return p;
  }
  async softDeleteProduct(id: number) {
    await db.update(products).set({ deletedAt: new Date(), isActive: false, isFeatured: false } as any).where(eq(products.id, id));
  }
  async getActiveFeaturedListingForProduct(productId: number) {
    const now = new Date();
    const listings = await db.select().from(featuredListings)
      .where(and(eq(featuredListings.productId, productId), eq(featuredListings.isActive, true)));
    return listings.find(fl => fl.isLifetime || (fl.expiresAt && fl.expiresAt > now)) || null;
  }
  async restoreProduct(id: number) {
    const activeListing = await this.getActiveFeaturedListingForProduct(id);
    await db.update(products).set({ deletedAt: null, isActive: true, isFeatured: activeListing ? true : false } as any).where(eq(products.id, id));
  }
  async permanentDeleteProduct(id: number) {
    await db.delete(reviews).where(eq(reviews.productId, id));
    await db.delete(featuredListings).where(eq(featuredListings.productId, id));
    await db.delete(orderItems).where(eq(orderItems.productId, id));
    await db.delete(products).where(eq(products.id, id));
  }
  async getVendorProducts(vendorId: number) {
    return await db.query.products.findMany({ where: (p, { and, isNull }) => and(eq(p.vendorId, vendorId), isNull(p.deletedAt)), with: { category: true } });
  }
  async getVendorDeletedProducts(vendorId: number) {
    return await db.query.products.findMany({ where: (p, { and, isNotNull }) => and(eq(p.vendorId, vendorId), isNotNull(p.deletedAt)), with: { category: true }, orderBy: [desc(products.createdAt)] });
  }
  async deactivateVendorProducts(vendorId: number) {
    await db.update(products).set({ isActive: false }).where(eq(products.vendorId, vendorId));
  }

  // ─── Categories ───────────────────────────────────────────────────────────
  async getCategories() {
    return await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id));
  }
  async createCategory(category: InsertCategory) {
    const all = await db.select().from(categories);
    const maxOrder = all.reduce((m, c) => Math.max(m, c.sortOrder ?? 0), 0);
    const [c] = await db.insert(categories).values({ ...category, sortOrder: maxOrder + 1 }).returning();
    return c;
  }
  async deleteCategory(id: number) {
    await db.delete(categories).where(eq(categories.id, id));
  }
  async reorderCategories(orderedIds: number[]) {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.update(categories).set({ sortOrder: i }).where(eq(categories.id, orderedIds[i]));
    }
  }

  // ─── Featured Listings ────────────────────────────────────────────────────
  async getFeaturedListings() {
    return await db.query.featuredListings.findMany({
      with: { product: { with: { vendor: { with: { user: true } } } }, vendor: true },
      orderBy: [desc(featuredListings.startedAt)]
    });
  }
  async getActiveFeaturedProducts() {
    const now = new Date();
    const activeListings = await db.query.featuredListings.findMany({
      where: eq(featuredListings.isActive, true),
      with: { product: { with: { category: true, vendor: { with: { user: true } } } } },
      orderBy: [asc(featuredListings.startedAt)],
    });
    const seen = new Set<number>();
    const result = [];
    for (const fl of activeListings) {
      if (!fl.product || !fl.product.isActive) continue;
      if (fl.isLifetime || (fl.expiresAt && fl.expiresAt > now)) {
        if (!seen.has(fl.productId)) {
          seen.add(fl.productId);
          result.push(fl.product);
        }
      }
    }
    return result;
  }
  async createFeaturedListing(data: InsertFeaturedListing) {
    const [fl] = await db.insert(featuredListings).values(data as any).returning();
    await db.update(products).set({ isFeatured: true }).where(eq(products.id, data.productId));
    return fl;
  }
  async deactivateFeaturedListing(id: number) {
    const [fl] = await db.update(featuredListings).set({ isActive: false }).where(eq(featuredListings.id, id)).returning();
    if (fl) {
      const others = await db.select().from(featuredListings)
        .where(and(eq(featuredListings.productId, fl.productId), eq(featuredListings.isActive, true)));
      if (others.length === 0) {
        await db.update(products).set({ isFeatured: false }).where(eq(products.id, fl.productId));
      }
    }
    return fl;
  }
  async purchaseFeaturedListing(vendorId: number, productId: number, durationDays: number, cost: number) {
    const vendor = await this.getVendorById(vendorId);
    if (!vendor) throw new Error("Vendor not found");
    if (vendor.walletBalance < cost) throw new Error("Insufficient vendor wallet balance");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    await this.updateVendorWallet(vendorId, -cost);
    if (vendor.userId) {
      await this.addWalletTransaction({ userId: vendor.userId, amount: -cost, type: "featured", description: `Featured listing for product #${productId} (${durationDays} day${durationDays > 1 ? 's' : ''})` });
    }
    return this.createFeaturedListing({ productId, vendorId, durationDays, cost, expiresAt, isLifetime: false, isActive: true, grantedByAdmin: false });
  }
  async grantLifetimeFeatured(productId: number) {
    return this.createFeaturedListing({ productId, vendorId: null as any, durationDays: null as any, cost: 0, expiresAt: null as any, isLifetime: true, isActive: true, grantedByAdmin: true });
  }

  // ─── Orders ───────────────────────────────────────────────────────────────
  async createOrder(orderData: InsertOrder & { discount?: number }, items: {productId: number, quantity: number, priceAtTime: number, vendorId?: number}[]) {
    return await db.transaction(async (tx) => {
      const now = new Date();
      const etaDays = orderData.shippingMethod === 'express' ? 3 : 7;
      const estimatedDelivery = new Date(now.getTime() + etaDays * 24 * 60 * 60 * 1000);
      const [order] = await tx.insert(orders).values({ ...orderData, estimatedDelivery } as any).returning();

      for (const item of items) {
        await tx.insert(orderItems).values({
          orderId: order.id, productId: item.productId,
          vendorId: item.vendorId ?? null, quantity: item.quantity, priceAtTime: item.priceAtTime
        });
        const [product] = await tx.select().from(products).where(eq(products.id, item.productId));
        if (product) {
          await tx.update(products)
            .set({ stock: Math.max(0, product.stock - item.quantity) })
            .where(eq(products.id, product.id));
        }

        // Credit vendor's pendingBalance
        if (item.vendorId) {
          const itemTotal = item.priceAtTime * item.quantity;
          const [vendor] = await tx.select().from(vendors).where(eq(vendors.id, item.vendorId));
          if (vendor) {
            await tx.update(vendors)
              .set({ pendingBalance: vendor.pendingBalance + itemTotal })
              .where(eq(vendors.id, item.vendorId));
          }
        }
      }
      return order;
    });
  }

  async confirmDelivery(orderId: number, userId: number) {
    // Move vendor pending balance → wallet balance for all items in this order
    return await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
      if (!order) throw new Error("Order not found");
      if (order.userId !== userId) throw new Error("Not your order");
      if (order.status === 'delivered') throw new Error("Already confirmed");

      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));

      const [cfg] = await db.select({ vendorCommissionRate: siteConfig.vendorCommissionRate }).from(siteConfig).limit(1);
      const commissionRate = (cfg?.vendorCommissionRate ?? 15) / 100;

      for (const item of items) {
        if (item.vendorId && !item.vendorPaid) {
          const itemTotal = item.priceAtTime * item.quantity;
          const platformTax = Math.round(itemTotal * commissionRate);
          const netPayout = itemTotal - platformTax;
          const [vendor] = await tx.select().from(vendors).where(eq(vendors.id, item.vendorId));
          if (vendor) {
            await tx.update(vendors)
              .set({
                pendingBalance: Math.max(0, vendor.pendingBalance - itemTotal),
                walletBalance: vendor.walletBalance + netPayout
              })
              .where(eq(vendors.id, item.vendorId));
          }
          await tx.update(orderItems).set({ vendorPaid: true }).where(eq(orderItems.id, item.id));
        }
      }

      const [updated] = await tx.update(orders)
        .set({ status: 'delivered', buyerConfirmedAt: new Date() })
        .where(eq(orders.id, orderId)).returning();
      return updated;
    });
  }

  // Auto-confirm shipped orders after delivery window + 1 day grace
  // Standard (7-day): auto-confirm 8 days after shipped
  // Express (1-day): auto-confirm 2 days after shipped
  async autoConfirmShippedOrders() {
    const now = Date.now();
    const shippedOrders = await db.query.orders.findMany({
      where: and(eq(orders.status, 'shipped'), isNull(orders.buyerConfirmedAt)),
      with: { items: true }
    });
    const toConfirm = shippedOrders.filter(o => {
      const ref = o.shippedAt ? new Date(o.shippedAt) : (o.createdAt ? new Date(o.createdAt) : new Date());
      const daysSince = (now - ref.getTime()) / (24 * 60 * 60 * 1000);
      const threshold = o.shippingMethod === 'express' ? 2 : 8;
      return daysSince >= threshold;
    });
    const [cfg] = await db.select({ vendorCommissionRate: siteConfig.vendorCommissionRate }).from(siteConfig).limit(1);
    const commissionRate = (cfg?.vendorCommissionRate ?? 15) / 100;

    for (const order of toConfirm) {
      await db.transaction(async (tx) => {
        for (const item of (order as any).items || []) {
          if (item.vendorId && !item.vendorPaid) {
            const itemTotal = item.priceAtTime * item.quantity;
            const platformTax = Math.round(itemTotal * commissionRate);
            const netPayout = itemTotal - platformTax;
            const [vendor] = await tx.select().from(vendors).where(eq(vendors.id, item.vendorId));
            if (vendor) {
              await tx.update(vendors)
                .set({ pendingBalance: Math.max(0, vendor.pendingBalance - itemTotal), walletBalance: vendor.walletBalance + netPayout })
                .where(eq(vendors.id, item.vendorId));
            }
            await tx.update(orderItems).set({ vendorPaid: true }).where(eq(orderItems.id, item.id));
          }
        }
        await tx.update(orders)
          .set({ status: 'delivered', buyerConfirmedAt: new Date() })
          .where(eq(orders.id, order.id));
      });
    }
    return toConfirm.length;
  }

  async getMyOrders(userId: number) {
    return await db.query.orders.findMany({
      where: eq(orders.userId, userId),
      with: { items: { with: { product: true } } },
      orderBy: [desc(orders.createdAt)]
    });
  }
  async getOrder(id: number) {
    return await db.query.orders.findFirst({
      where: eq(orders.id, id),
      with: { items: { with: { product: true } }, user: true }
    });
  }
  async getAllOrders() {
    return await db.query.orders.findMany({
      with: { user: true, items: { with: { product: true, vendor: true } } },
      orderBy: [desc(orders.createdAt)]
    });
  }
  async getVendorOrders(vendorId: number) {
    const allOrders = await db.query.orders.findMany({
      with: { user: true, items: { with: { product: true, vendor: true } } },
      orderBy: [desc(orders.createdAt)]
    });
    return allOrders.filter(order =>
      order.items.some((item: any) => item.vendorId === vendorId)
    );
  }
  async updateOrderStatus(id: number, status: string, trackingNumber?: string) {
    const updateData: any = { status };
    if (trackingNumber !== undefined) updateData.trackingNumber = trackingNumber || null;
    if (status === 'shipped') updateData.shippedAt = new Date();
    const [o] = await db.update(orders).set(updateData).where(eq(orders.id, id)).returning();
    return o;
  }

  // ─── Order Messages ───────────────────────────────────────────────────────
  async getOrderMessages(orderId: number) {
    return await db.query.orderMessages.findMany({
      where: eq(orderMessages.orderId, orderId),
      with: { user: true },
      orderBy: [orderMessages.createdAt]
    });
  }
  async createOrderMessage(data: { orderId: number; userId: number; senderRole: string; message: string }) {
    const [m] = await db.insert(orderMessages).values(data).returning();
    return m;
  }

  // ─── Wallet Transactions ─────────────────────────────────────────────────
  async addWalletTransaction(data: {userId: number, amount: number, type: string, description: string, adminId?: number}) {
    const [tx] = await db.insert(walletTransactions).values(data).returning();
    return tx;
  }
  async getWalletHistory(userId: number) {
    return await db.query.walletTransactions.findMany({
      where: eq(walletTransactions.userId, userId),
      orderBy: [desc(walletTransactions.createdAt)]
    });
  }
  async getAllWalletTransactions() {
    return await db.query.walletTransactions.findMany({
      with: { user: true },
      orderBy: [desc(walletTransactions.createdAt)]
    });
  }

  // ─── Vendors ──────────────────────────────────────────────────────────────
  async updateVendorLastSeen(vendorId: number) {
    await db.update(vendors).set({ lastSeen: new Date() } as any).where(eq(vendors.id, vendorId));
  }
  async getAllVendors() {
    return await db.query.vendors.findMany({ where: isNull(vendors.deletedAt), with: { user: true } });
  }
  async getDeletedVendors() {
    return await db.query.vendors.findMany({ where: (v, { isNotNull }) => isNotNull(v.deletedAt), with: { user: true }, orderBy: [desc(vendors.createdAt)] });
  }
  async getVendorById(id: number) {
    return await db.query.vendors.findFirst({ where: eq(vendors.id, id), with: { user: true } });
  }
  async getVendorByUserId(userId: number) {
    return await db.query.vendors.findFirst({ where: eq(vendors.userId, userId) });
  }
  async createVendor(data: InsertVendor & { maxProductPrice?: number }) {
    const [v] = await db.insert(vendors).values(data as any).returning();
    await this.updateUserRole(data.userId!, "vendor");
    return v;
  }
  async updateVendor(id: number, data: Partial<InsertVendor>) {
    const [v] = await db.update(vendors).set(data as any).where(eq(vendors.id, id)).returning();
    return v;
  }
  async updateVendorWallet(id: number, amount: number) {
    const vendor = await this.getVendorById(id);
    if (!vendor) throw new Error("Vendor not found");
    const [updated] = await db.update(vendors)
      .set({ walletBalance: vendor.walletBalance + amount })
      .where(eq(vendors.id, id)).returning();
    return updated;
  }
  async updateVendorPendingBalance(id: number, amount: number) {
    const vendor = await this.getVendorById(id);
    if (!vendor) throw new Error("Vendor not found");
    const [updated] = await db.update(vendors)
      .set({ pendingBalance: vendor.pendingBalance + amount })
      .where(eq(vendors.id, id)).returning();
    return updated;
  }
  async deactivateVendor(id: number) {
    const vendor = await this.getVendorById(id);
    if (!vendor) throw new Error("Vendor not found");
    const [v] = await db.update(vendors).set({ isActive: false }).where(eq(vendors.id, id)).returning();
    if (vendor.userId) await this.updateUserRole(vendor.userId, "user");
    await this.deactivateVendorProducts(id);
    return v;
  }
  async activateVendor(id: number) {
    const vendor = await this.getVendorById(id);
    if (!vendor) throw new Error("Vendor not found");
    const [v] = await db.update(vendors).set({ isActive: true }).where(eq(vendors.id, id)).returning();
    if (vendor.userId) await this.updateUserRole(vendor.userId, "vendor");
    return v;
  }
  async deleteVendor(id: number) {
    const vendor = await this.getVendorById(id);
    if (!vendor) throw new Error("Vendor not found");
    await this.deactivateVendorProducts(id);
    if (vendor.userId) await this.updateUserRole(vendor.userId, "user");
    await db.update(vendors).set({ deletedAt: new Date(), isActive: false } as any).where(eq(vendors.id, id));
  }
  async restoreVendor(id: number) {
    const vendor = await this.getVendorById(id);
    if (!vendor) throw new Error("Vendor not found");
    const [v] = await db.update(vendors).set({ deletedAt: null, isActive: false } as any).where(eq(vendors.id, id)).returning();
    if (vendor.userId) await this.updateUserRole(vendor.userId, "vendor");
    return v;
  }
  async updateVendorProfile(vendorId: number, data: { shopName?: string; shopDescription?: string; logoUrl?: string; cardTextColor?: string | null; cardBgColor?: string | null; cardBorderRadius?: number | null; modalBgColor?: string | null; modalAccentColor?: string | null }) {
    const [v] = await db.update(vendors).set(data as any).where(eq(vendors.id, vendorId)).returning();
    return v;
  }
  async getVendorPublicProfile(vendorId: number) {
    const vendor = await db.query.vendors.findFirst({
      where: eq(vendors.id, vendorId),
      with: { user: true }
    });
    if (!vendor) return null;
    const vendorProducts = await db.query.products.findMany({
      where: and(eq(products.vendorId, vendorId), eq(products.isActive, true)),
      with: { category: true },
      orderBy: [desc(products.createdAt)]
    });
    return { ...vendor, products: vendorProducts };
  }

  async getVendorStats(vendorId: number) {
    const vendor = await db.query.vendors.findFirst({ where: eq(vendors.id, vendorId) });
    if (!vendor) return { successfulOrders: 0, totalOrders: 0, avgRating: 0, reviewCount: 0 };

    // Get all orders that contain this vendor's items
    const allOrderItems = await db.query.orderItems.findMany({
      where: eq(orderItems.vendorId, vendorId),
      with: { order: true }
    });
    const uniqueOrderIds = [...new Set(allOrderItems.map(i => i.orderId))];
    const totalOrders = uniqueOrderIds.length;
    const successfulOrders = allOrderItems
      .filter(i => (i.order as any)?.status === 'delivered')
      .reduce<Set<number>>((set, i) => { set.add(i.orderId); return set; }, new Set()).size;

    // Get product reviews for this vendor's products
    const vendorProductIds = (await db.query.products.findMany({
      where: eq(products.vendorId, vendorId),
      columns: { id: true }
    })).map(p => p.id);

    let avgRating = 0;
    let reviewCount = 0;
    if (vendorProductIds.length > 0) {
      const allReviews = await db.query.reviews.findMany({
        where: inArray(reviews.productId, vendorProductIds)
      });
      reviewCount = allReviews.length;
      avgRating = reviewCount > 0 ? allReviews.reduce((s, r) => s + r.rating, 0) / reviewCount : 0;
    }

    return { successfulOrders, totalOrders, avgRating: Math.round(avgRating * 10) / 10, reviewCount };
  }

  // ─── Disputes ─────────────────────────────────────────────────────────────
  async getDisputes() {
    return await db.query.disputes.findMany({
      with: { user: true, order: true },
      orderBy: [desc(disputes.createdAt)]
    });
  }
  async getUserDisputes(userId: number) {
    return await db.query.disputes.findMany({
      where: eq(disputes.userId, userId),
      with: { order: true },
      orderBy: [desc(disputes.createdAt)]
    });
  }
  async getVendorDisputes(vendorId: number) {
    const vendorOrders = await this.getVendorOrders(vendorId);
    const orderIds = vendorOrders.map(o => o.id);
    if (orderIds.length === 0) return [];
    return await db.query.disputes.findMany({
      with: { user: true, order: true },
      orderBy: [desc(disputes.createdAt)]
    }).then(all => all.filter(d => d.orderId && orderIds.includes(d.orderId)));
  }
  async createDispute(data: InsertDispute & { userId: number }) {
    const [d] = await db.insert(disputes).values(data).returning();
    return d;
  }
  async updateDispute(id: number, status: string, adminNote?: string) {
    const [d] = await db.update(disputes)
      .set({ status, ...(adminNote !== undefined ? { adminNote } : {}) })
      .where(eq(disputes.id, id)).returning();
    return d;
  }

  // ─── Dispute Messages ─────────────────────────────────────────────────────
  async getDisputeMessages(disputeId: number) {
    return await db.query.disputeMessages.findMany({
      where: eq(disputeMessages.disputeId, disputeId),
      with: { user: true },
      orderBy: [disputeMessages.createdAt]
    });
  }
  async createDisputeMessage(data: { disputeId: number; userId: number; senderRole: string; message: string }) {
    const [m] = await db.insert(disputeMessages).values(data).returning();
    return m;
  }

  // ─── Vendor-Admin Messages ────────────────────────────────────────────────
  async getVendorAdminMessages(vendorId: number) {
    return await db.query.vendorAdminMessages.findMany({
      where: eq(vendorAdminMessages.vendorId, vendorId),
      with: { user: true },
      orderBy: [vendorAdminMessages.createdAt]
    });
  }
  async createVendorAdminMessage(data: { vendorId: number; userId: number; senderRole: string; message: string }) {
    const [m] = await db.insert(vendorAdminMessages).values(data).returning();
    return m;
  }
  async getAllVendorChats() {
    const msgs = await db.select().from(vendorAdminMessages).orderBy(desc(vendorAdminMessages.createdAt));
    const vendorIds = [...new Set(msgs.map(m => m.vendorId))];
    return vendorIds;
  }
  async getVendorChatPreviews() {
    const allVendors = await db.query.vendors.findMany({
      where: eq(vendors.isActive, true),
      with: { user: true }
    });
    const allMsgs = await db.select().from(vendorAdminMessages).orderBy(desc(vendorAdminMessages.createdAt));
    const latestByVendor = new Map<number, typeof allMsgs[0]>();
    for (const msg of allMsgs) {
      if (!latestByVendor.has(msg.vendorId)) latestByVendor.set(msg.vendorId, msg);
    }
    const previews = allVendors.map(v => ({ ...v, lastMessage: latestByVendor.get(v.id) || null }));
    previews.sort((a, b) => {
      if (!a.lastMessage && !b.lastMessage) return 0;
      if (!a.lastMessage) return 1;
      if (!b.lastMessage) return -1;
      return new Date(b.lastMessage.createdAt).getTime() - new Date(a.lastMessage.createdAt).getTime();
    });
    return previews;
  }

  // ─── Withdrawal Requests (redesigned) ─────────────────────────────────────
  async createWithdrawalRequest(vendorId: number, amount: number, opts?: { note?: string; method?: string; phoneNumber?: string }) {
    const [r] = await db.insert(withdrawalRequests).values({
      vendorId, amount,
      note: opts?.note || null,
      method: opts?.method || null,
      phoneNumber: opts?.phoneNumber || null
    }).returning();
    return r;
  }
  async getVendorWithdrawals(vendorId: number) {
    return await db.query.withdrawalRequests.findMany({
      where: eq(withdrawalRequests.vendorId, vendorId),
      orderBy: [desc(withdrawalRequests.createdAt)]
    });
  }
  async getAllWithdrawalRequests() {
    return await db.query.withdrawalRequests.findMany({
      with: { vendor: { with: { user: true } } },
      orderBy: [desc(withdrawalRequests.createdAt)]
    });
  }
  async processWithdrawalRequest(id: number, status: 'sent' | 'completed' | 'rejected', adminNote?: string) {
    const [req] = await db.select().from(withdrawalRequests).where(eq(withdrawalRequests.id, id));
    if (!req) throw new Error("Withdrawal request not found");
    if (req.status === 'completed' || req.status === 'rejected') throw new Error("Request already finalized");

    // Debit vendor wallet only when marking as "sent"
    if (status === 'sent') {
      const vendor = await this.getVendorById(req.vendorId);
      if (!vendor) throw new Error("Vendor not found");
      if (vendor.walletBalance < req.amount) throw new Error("Insufficient vendor balance");
      await this.updateVendorWallet(req.vendorId, -req.amount);
      if (vendor.userId) {
        await this.addWalletTransaction({
          userId: vendor.userId,
          amount: -req.amount,
          type: "withdrawal",
          description: `Withdrawal via ${req.method?.toUpperCase() || 'unknown'} to ${req.phoneNumber || '—'} — #${id}`
        });
      }
    }

    const [updated] = await db.update(withdrawalRequests)
      .set({ status, adminNote: adminNote || null, processedAt: new Date() })
      .where(eq(withdrawalRequests.id, id)).returning();
    return updated;
  }

  // ─── Deposit Requests ─────────────────────────────────────────────────────
  async createDepositRequest(userId: number, amount: number, screenshotData?: string, screenshotMime?: string, method?: string, referenceNumber?: string) {
    const [r] = await db.insert(depositRequests).values({ userId, amount, screenshotData: screenshotData || null, screenshotMime: screenshotMime || null, method: method || 'gcash', referenceNumber: referenceNumber || null } as any).returning();
    return r;
  }
  async getAllMembers() {
    const allUsers = await this.getAllUsers();
    return allUsers.filter((u: any) => u.role === 'user').map((u: any) => ({ id: u.id, username: u.username, createdAt: u.createdAt, isVip: u.isVip }));
  }
  async getUserDepositRequests(userId: number) {
    return await db.select().from(depositRequests).where(eq(depositRequests.userId, userId)).orderBy(desc(depositRequests.createdAt));
  }
  async getAllDepositRequests() {
    return await db.query.depositRequests.findMany({
      with: { user: true },
      orderBy: [desc(depositRequests.createdAt)]
    });
  }
  async processDepositRequest(id: number, status: 'confirmed' | 'declined', adminId: number, adminNote?: string) {
    const [req] = await db.select().from(depositRequests).where(eq(depositRequests.id, id));
    if (!req) throw new Error("Deposit request not found");
    if (req.status !== 'pending') throw new Error("Already processed");

    if (status === 'confirmed') {
      await this.updateUserWallet(req.userId, req.amount);
      await this.addWalletTransaction({
        userId: req.userId,
        amount: req.amount,
        type: "deposit",
        description: `Wallet top-up confirmed by admin — Deposit #${id}`,
        adminId
      });
    }

    const [updated] = await db.update(depositRequests)
      .set({ status, adminId, adminNote: adminNote || null, processedAt: new Date() })
      .where(eq(depositRequests.id, id)).returning();
    return updated;
  }

  // ─── Vendor Applications ──────────────────────────────────────────────────
  async createVendorApplication(data: { userId: number; shopName: string; shopDescription?: string; logoUrl?: string; maxProductPrice: number; screenshotData?: string; screenshotMime?: string }) {
    const [a] = await db.insert(vendorApplications).values(data as any).returning();
    return a;
  }
  async getVendorApplications() {
    const rows = await db.query.vendorApplications.findMany({
      orderBy: [desc(vendorApplications.createdAt)]
    });
    // Join user info manually
    const result = await Promise.all(rows.map(async (app) => {
      const user = await this.getUser(app.userId);
      return { ...app, user: user ? { id: user.id, username: user.username } : { id: app.userId, username: '?' } };
    }));
    return result;
  }
  async getUserVendorApplication(userId: number) {
    return await db.query.vendorApplications.findFirst({
      where: eq(vendorApplications.userId, userId),
      orderBy: [desc(vendorApplications.createdAt)]
    });
  }
  async processVendorApplication(id: number, status: 'approved' | 'rejected', adminId: number, adminNote?: string) {
    const [app] = await db.select().from(vendorApplications).where(eq(vendorApplications.id, id));
    if (!app) throw new Error("Application not found");
    if (app.status !== 'pending') throw new Error("Already processed");

    if (status === 'approved') {
      const user = await this.getUser(app.userId);
      if (!user) throw new Error("User not found");
      // Check if already a vendor
      const existing = await this.getVendorByUserId(app.userId);
      if (!existing) {
        await this.createVendor({
          userId: app.userId, shopName: app.shopName,
          shopDescription: app.shopDescription || undefined,
          logoUrl: app.logoUrl || undefined,
          isActive: true, maxProductPrice: app.maxProductPrice
        } as any);
      }
    }

    const [updated] = await db.update(vendorApplications)
      .set({ status, adminId, adminNote: adminNote || null, processedAt: new Date() })
      .where(eq(vendorApplications.id, id)).returning();
    return updated;
  }

  // ─── Reviews (paginated, post-delivery gating) ────────────────────────────
  async getProductReviews(productId: number, page: number = 1, perPage: number = 5) {
    const allReviews = await db.query.reviews.findMany({
      where: eq(reviews.productId, productId),
      with: { user: true },
      orderBy: [desc(reviews.createdAt)]
    });
    const total = allReviews.length;
    const paginated = allReviews.slice((page - 1) * perPage, page * perPage);
    return { reviews: paginated, total, page, perPage, totalPages: Math.ceil(total / perPage) };
  }
  async getUserDeliveredProductIds(userId: number): Promise<number[]> {
    const userOrders = await db.query.orders.findMany({
      where: and(eq(orders.userId, userId), eq(orders.status, 'delivered')),
      with: { items: true }
    });
    const ids = new Set<number>();
    for (const order of userOrders) {
      for (const item of (order as any).items || []) {
        ids.add(item.productId);
      }
    }
    return [...ids];
  }
  async hasUserReviewedProduct(userId: number, productId: number): Promise<boolean> {
    const [review] = await db.select().from(reviews).where(and(eq(reviews.userId, userId), eq(reviews.productId, productId)));
    return !!review;
  }

  // ─── VIP ──────────────────────────────────────────────────────────────────
  async grantVip(userId: number, durationDays: number) {
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    await db.insert(vipSubscriptions).values({ userId, cost: 0, durationDays, expiresAt });
    return this.updateUserVip(userId, true, expiresAt);
  }

  // ─── Reviews (create) ─────────────────────────────────────────────────────
  async createReview(data: { userId: number; productId: number; rating: number; comment: string }) {
    const [r] = await db.insert(reviews).values(data).returning();
    return r;
  }

  // ─── Dashboard Stats ──────────────────────────────────────────────────────
  async getDashboardStats() {
    const allUsers = await db.select().from(users);
    const allOrders = await db.select().from(orders);
    const allVendors = await db.select().from(vendors);
    const lowStock = await db.select().from(products).where(eq(products.stock, 0));
    const allWithdrawals = await db.select().from(withdrawalRequests);
    const allDeposits = await db.select().from(depositRequests);
    const allApps = await db.select().from(vendorApplications);

    const totalSales = allOrders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + o.totalAmount, 0);
    const totalPendingBalance = allVendors.reduce((sum, v) => sum + v.pendingBalance, 0);
    const totalVendorWallet = allVendors.reduce((sum, v) => sum + v.walletBalance, 0);
    const pendingOrdersCount = allOrders.filter(o => o.status === 'pending').length;
    const pendingWithdrawals = allWithdrawals.filter(w => w.status === 'pending').length;
    const pendingDeposits = allDeposits.filter(d => d.status === 'pending').length;
    const pendingVendorApplications = allApps.filter(a => a.status === 'pending').length;

    return {
      totalSales, totalUsers: allUsers.length, totalOrders: allOrders.length,
      totalVendors: allVendors.length, lowStockProducts: lowStock,
      totalPendingBalance, totalVendorWallet, pendingOrdersCount,
      pendingWithdrawals, pendingDeposits, pendingVendorApplications
    };
  }

  async getVendorDashboardStats(vendorId: number) {
    const vendorProducts = await this.getVendorProducts(vendorId);
    const vendorOrders = await this.getVendorOrders(vendorId);
    const totalRevenue = vendorOrders.filter(o => o.status !== 'cancelled').reduce((sum, o) => {
      const vendorItems = o.items.filter((i: any) => i.vendorId === vendorId);
      return sum + vendorItems.reduce((s: number, i: any) => s + i.priceAtTime * i.quantity, 0);
    }, 0);
    return { totalProducts: vendorProducts.length, totalOrders: vendorOrders.length, totalRevenue };
  }

  // ─── Community Chat ────────────────────────────────────────────────────────
  async getCommunityMessages(limit = 150) {
    return db.select({
      id: communityMessages.id,
      userId: communityMessages.userId,
      message: communityMessages.message,
      createdAt: communityMessages.createdAt,
      user: { id: users.id, username: users.username, role: users.role, chatMuted: users.chatMuted },
    }).from(communityMessages)
      .innerJoin(users, eq(communityMessages.userId, users.id))
      .orderBy(asc(communityMessages.createdAt))
      .limit(limit);
  }

  async createCommunityMessage(userId: number, message: string) {
    const [msg] = await db.insert(communityMessages).values({ userId, message }).returning();
    return msg;
  }

  async deleteCommunityMessage(id: number) {
    await db.delete(communityMessages).where(eq(communityMessages.id, id));
  }

  async clearAllCommunityMessages() {
    await db.delete(communityMessages);
  }

  async setChatMuted(userId: number, muted: boolean) {
    await db.update(users).set({ chatMuted: muted }).where(eq(users.id, userId));
  }

  async getUserOrderCount(userId: number) {
    const [row] = await db.select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(eq(orders.userId, userId));
    return row?.count ?? 0;
  }

  // ─── Announcement Slides ───────────────────────────────────────────────────
  async getAnnouncementSlides() {
    return db.select().from(announcementSlides)
      .where(eq(announcementSlides.isActive, true))
      .orderBy(asc(announcementSlides.sortOrder));
  }

  async getAllAnnouncementSlides() {
    return db.select().from(announcementSlides)
      .orderBy(asc(announcementSlides.sortOrder));
  }

  async createAnnouncementSlide(data: { imageData: string; imageMime: string; linkUrl?: string | null; sortOrder?: number }) {
    const [slide] = await db.insert(announcementSlides).values(data).returning();
    return slide;
  }

  async updateAnnouncementSlide(id: number, data: Partial<{ imageData: string; imageMime: string; linkUrl: string | null; sortOrder: number; isActive: boolean }>) {
    const [slide] = await db.update(announcementSlides).set(data).where(eq(announcementSlides.id, id)).returning();
    return slide;
  }

  async deleteAnnouncementSlide(id: number) {
    await db.delete(announcementSlides).where(eq(announcementSlides.id, id));
  }

  // ─── Notification Counts ──────────────────────────────────────────────────
  async getAdminNotificationCounts() {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const [orderCount, disputeCount, appCount, depositCount, withdrawalCount, chatCount] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(orders).where(eq(orders.status, 'pending')),
      db.select({ count: sql<number>`count(*)::int` }).from(disputes).where(eq(disputes.status, 'open')),
      db.select({ count: sql<number>`count(*)::int` }).from(vendorApplications).where(eq(vendorApplications.status, 'pending')),
      db.select({ count: sql<number>`count(*)::int` }).from(depositRequests).where(eq(depositRequests.status, 'pending')),
      db.select({ count: sql<number>`count(*)::int` }).from(withdrawalRequests).where(eq(withdrawalRequests.status, 'pending')),
      db.select({ count: sql<number>`count(*)::int` }).from(vendorAdminMessages).innerJoin(users, eq(vendorAdminMessages.userId, users.id)).where(and(eq(users.role, 'vendor'), sql`${vendorAdminMessages.createdAt} > ${twoDaysAgo}`)),
    ]);
    return {
      orders: orderCount[0]?.count ?? 0,
      disputes: disputeCount[0]?.count ?? 0,
      vendorApps: appCount[0]?.count ?? 0,
      deposits: depositCount[0]?.count ?? 0,
      withdrawals: withdrawalCount[0]?.count ?? 0,
      chat: chatCount[0]?.count ?? 0,
    };
  }

  async getVendorNotificationCounts(vendorId: number) {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const [vendorOrders, vendorDisputesList, chatCount] = await Promise.all([
      this.getVendorOrders(vendorId),
      this.getVendorDisputes(vendorId),
      db.select({ count: sql<number>`count(*)::int` }).from(vendorAdminMessages).innerJoin(users, eq(vendorAdminMessages.userId, users.id)).where(and(eq(vendorAdminMessages.vendorId, vendorId), eq(users.role, 'admin'), sql`${vendorAdminMessages.createdAt} > ${twoDaysAgo}`)),
    ]);
    return {
      orders: vendorOrders.filter((o: any) => o.status === 'pending').length,
      disputes: vendorDisputesList.filter((d: any) => d.status === 'open').length,
      chat: chatCount[0]?.count ?? 0,
    };
  }

  // ─── Vendor Bond / Max Price ───────────────────────────────────────────────
  async updateVendorMaxPrice(vendorId: number, maxProductPrice: number) {
    const [updated] = await db.update(vendors).set({ maxProductPrice }).where(eq(vendors.id, vendorId)).returning();
    return updated;
  }

  async vendorIncreaseBond(vendorId: number, amountCents: number) {
    const vendor = await this.getVendorById(vendorId);
    if (!vendor) throw new Error("Vendor not found");
    if (vendor.walletBalance < amountCents) throw new Error("Insufficient wallet balance");
    const [updated] = await db.update(vendors)
      .set({ walletBalance: vendor.walletBalance - amountCents, maxProductPrice: (vendor.maxProductPrice ?? 0) + amountCents })
      .where(eq(vendors.id, vendorId)).returning();
    await db.insert(walletTransactions).values({
      userId: vendor.userId!,
      amount: -amountCents,
      type: 'debit',
      description: `Bond increase — raised max price cap by ₱${(amountCents / 100).toFixed(2)}`,
    });
    return updated;
  }

  // ─── Home Sections ────────────────────────────────────────────────────────
  async getHomeSections() {
    return db.select().from(homeSections).where(isNull(homeSections.deletedAt)).orderBy(asc(homeSections.sortOrder), asc(homeSections.id));
  }
  async getAllHomeSectionsIncludingDeleted() {
    return db.select().from(homeSections).orderBy(asc(homeSections.sortOrder), asc(homeSections.id));
  }
  async getVisibleHomeSections() {
    return db.select().from(homeSections).where(and(eq(homeSections.isVisible, true), isNull(homeSections.deletedAt))).orderBy(asc(homeSections.sortOrder), asc(homeSections.id));
  }
  async getTrashedHomeSections() {
    const { isNotNull } = await import("drizzle-orm");
    return db.select().from(homeSections).where(isNotNull(homeSections.deletedAt)).orderBy(asc(homeSections.sortOrder), asc(homeSections.id));
  }
  async createHomeSection(data: InsertHomeSection) {
    const [row] = await db.insert(homeSections).values(data).returning();
    return row;
  }
  async updateHomeSection(id: number, data: Partial<InsertHomeSection>) {
    const [row] = await db.update(homeSections).set(data).where(eq(homeSections.id, id)).returning();
    return row;
  }
  async deleteHomeSection(id: number) {
    const [section] = await db.select().from(homeSections).where(eq(homeSections.id, id)).limit(1);
    if (section?.isProtected) throw new Error("Cannot delete a protected section.");
    await db.update(homeSections).set({ deletedAt: new Date() }).where(eq(homeSections.id, id));
  }
  async restoreHomeSection(id: number) {
    const [row] = await db.update(homeSections).set({ deletedAt: null }).where(eq(homeSections.id, id)).returning();
    return row;
  }
  async permanentDeleteHomeSection(id: number) {
    const [section] = await db.select().from(homeSections).where(eq(homeSections.id, id)).limit(1);
    if (section?.isProtected) throw new Error("Cannot permanently delete a protected section.");
    await db.delete(homeSections).where(eq(homeSections.id, id));
  }

  // ─── Site Config ──────────────────────────────────────────────────────────
  async getSiteConfig() {
    const [config] = await db.select().from(siteConfig).where(eq(siteConfig.id, 1));
    return config ?? null;
  }

  async updateSiteConfig(data: { siteName?: string | null; siteTagline?: string | null; logoUrl?: string | null; logoData?: string | null; logoMime?: string | null; footerCopyright?: string | null; collectionLabel?: string | null; gcashNumber?: string | null; gcashQrData?: string | null; gcashQrMime?: string | null; mayaNumber?: string | null; mayaQrData?: string | null; mayaQrMime?: string | null; shippingMethods?: string | null; vendorCommissionRate?: number }) {
    const existing = await this.getSiteConfig();
    if (!existing) {
      const [inserted] = await db.insert(siteConfig)
        .values({ id: 1, siteName: data.siteName ?? "Cubesandseas", siteTagline: data.siteTagline ?? null, logoUrl: data.logoUrl ?? null, logoData: data.logoData ?? null, logoMime: data.logoMime ?? null, footerCopyright: data.footerCopyright ?? null })
        .returning();
      return inserted;
    }
    const [updated] = await db.update(siteConfig)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(siteConfig.id, 1))
      .returning();
    return updated;
  }
}

export const storage = new DatabaseStorage();
