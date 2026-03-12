import { pgTable, text, serial, integer, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("user"), // "user", "admin", "vendor"
  walletBalance: integer("wallet_balance").notNull().default(0),
  isVip: boolean("is_vip").notNull().default(false),
  vipExpiresAt: timestamp("vip_expires_at"),
  chatMuted: boolean("chat_muted").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const usersRelations = relations(users, ({ many, one }) => ({
  orders: many(orders),
  walletTransactions: many(walletTransactions),
  reviews: many(reviews),
  disputes: many(disputes),
  vendor: one(vendors, { fields: [users.id], references: [vendors.userId] }),
  depositRequests: many(depositRequests),
}));

// Vendors
export const vendors = pgTable("vendors", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).unique(),
  shopName: text("shop_name").notNull(),
  shopDescription: text("shop_description"),
  logoUrl: text("logo_url"),
  walletBalance: integer("wallet_balance").notNull().default(0),
  pendingBalance: integer("pending_balance").notNull().default(0),
  maxProductPrice: integer("max_product_price"), // in cents; the vendor bond deposit
  isActive: boolean("is_active").notNull().default(true),
  lastSeen: timestamp("last_seen"),
  cardTextColor: text("card_text_color"),
  cardBgColor: text("card_bg_color"),
  cardBorderRadius: integer("card_border_radius").default(12),
  modalBgColor: text("modal_bg_color"),
  modalAccentColor: text("modal_accent_color"),
  createdAt: timestamp("created_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const vendorsRelations = relations(vendors, ({ one, many }) => ({
  user: one(users, { fields: [vendors.userId], references: [users.id] }),
  products: many(products),
  featuredListings: many(featuredListings),
  vendorMessages: many(vendorAdminMessages),
  withdrawalRequests: many(withdrawalRequests),
}));

// Categories
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

// Products
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  description: text("description").notNull(),
  categoryId: integer("category_id").references(() => categories.id),
  vendorId: integer("vendor_id").references(() => vendors.id),
  price: integer("price").notNull(),
  stock: integer("stock").notNull().default(0),
  sku: text("sku").notNull(),
  imageUrl: text("image_url"),
  isFeatured: boolean("is_featured").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
}, (t) => ({
  skuVendorUnique: uniqueIndex("products_sku_vendor_unique").on(t.sku, t.vendorId),
  slugVendorUnique: uniqueIndex("products_slug_vendor_unique").on(t.slug, t.vendorId),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  vendor: one(vendors, { fields: [products.vendorId], references: [vendors.id] }),
  reviews: many(reviews),
  featuredListings: many(featuredListings),
}));

// Featured Listings
export const featuredListings = pgTable("featured_listings", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => products.id).notNull(),
  vendorId: integer("vendor_id").references(() => vendors.id),
  durationDays: integer("duration_days"),
  cost: integer("cost").notNull().default(0),
  startedAt: timestamp("started_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
  isLifetime: boolean("is_lifetime").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  grantedByAdmin: boolean("granted_by_admin").notNull().default(false),
});

export const featuredListingsRelations = relations(featuredListings, ({ one }) => ({
  product: one(products, { fields: [featuredListings.productId], references: [products.id] }),
  vendor: one(vendors, { fields: [featuredListings.vendorId], references: [vendors.id] }),
}));

// Orders
export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderId: text("order_id").notNull().unique(),
  userId: integer("user_id").references(() => users.id).notNull(),
  subtotal: integer("subtotal").notNull(),
  shippingFee: integer("shipping_fee").notNull(),
  tax: integer("tax").notNull(),
  discount: integer("discount").notNull().default(0),
  totalAmount: integer("total_amount").notNull(),
  status: text("status").notNull().default("pending"),
  trackingNumber: text("tracking_number"),
  shippingAddress: text("shipping_address").notNull(),
  shippingMethod: text("shipping_method").notNull(),
  estimatedDelivery: timestamp("estimated_delivery"),
  shippedAt: timestamp("shipped_at"),               // set when vendor marks shipped
  buyerConfirmedAt: timestamp("buyer_confirmed_at"), // buyer clicked "Confirm Delivery"
  createdAt: timestamp("created_at").defaultNow(),
});

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
  disputes: many(disputes),
  messages: many(orderMessages),
}));

// Order Items
export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id).notNull(),
  productId: integer("product_id").references(() => products.id).notNull(),
  vendorId: integer("vendor_id").references(() => vendors.id),
  quantity: integer("quantity").notNull(),
  priceAtTime: integer("price_at_time").notNull(),
  vendorPaid: boolean("vendor_paid").notNull().default(false), // pendingBalance → walletBalance released
});

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
  vendor: one(vendors, { fields: [orderItems.vendorId], references: [vendors.id] }),
}));

// Order Messages (buyer <-> vendor chat per order)
export const orderMessages = pgTable("order_messages", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id).notNull(),
  userId: integer("user_id").references(() => users.id).notNull(),
  senderRole: text("sender_role").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const orderMessagesRelations = relations(orderMessages, ({ one }) => ({
  order: one(orders, { fields: [orderMessages.orderId], references: [orders.id] }),
  user: one(users, { fields: [orderMessages.userId], references: [users.id] }),
}));

// Wallet Transactions
export const walletTransactions = pgTable("wallet_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  amount: integer("amount").notNull(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  adminId: integer("admin_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const walletTransactionsRelations = relations(walletTransactions, ({ one }) => ({
  user: one(users, { fields: [walletTransactions.userId], references: [users.id] }),
}));

// Reviews
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  productId: integer("product_id").references(() => products.id).notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const reviewsRelations = relations(reviews, ({ one }) => ({
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
  product: one(products, { fields: [reviews.productId], references: [products.id] }),
}));

// Disputes
export const disputes = pgTable("disputes", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id),
  userId: integer("user_id").references(() => users.id).notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("open"),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const disputesRelations = relations(disputes, ({ one, many }) => ({
  user: one(users, { fields: [disputes.userId], references: [users.id] }),
  order: one(orders, { fields: [disputes.orderId], references: [orders.id] }),
  messages: many(disputeMessages),
}));

// Dispute Messages
export const disputeMessages = pgTable("dispute_messages", {
  id: serial("id").primaryKey(),
  disputeId: integer("dispute_id").references(() => disputes.id).notNull(),
  userId: integer("user_id").references(() => users.id).notNull(),
  senderRole: text("sender_role").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const disputeMessagesRelations = relations(disputeMessages, ({ one }) => ({
  dispute: one(disputes, { fields: [disputeMessages.disputeId], references: [disputes.id] }),
  user: one(users, { fields: [disputeMessages.userId], references: [users.id] }),
}));

// Vendor-Admin Messages
export const vendorAdminMessages = pgTable("vendor_admin_messages", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").references(() => vendors.id).notNull(),
  userId: integer("user_id").references(() => users.id).notNull(),
  senderRole: text("sender_role").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const vendorAdminMessagesRelations = relations(vendorAdminMessages, ({ one }) => ({
  vendor: one(vendors, { fields: [vendorAdminMessages.vendorId], references: [vendors.id] }),
  user: one(users, { fields: [vendorAdminMessages.userId], references: [users.id] }),
}));

// Withdrawal Requests (redesigned)
export const withdrawalRequests = pgTable("withdrawal_requests", {
  id: serial("id").primaryKey(),
  vendorId: integer("vendor_id").references(() => vendors.id).notNull(),
  amount: integer("amount").notNull(),
  status: text("status").notNull().default("pending"), // pending, sent, completed, rejected
  method: text("method"), // "gcash", "maya"
  phoneNumber: text("phone_number"),
  note: text("note"),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at").defaultNow(),
  processedAt: timestamp("processed_at"),
});

export const withdrawalRequestsRelations = relations(withdrawalRequests, ({ one }) => ({
  vendor: one(vendors, { fields: [withdrawalRequests.vendorId], references: [vendors.id] }),
}));

// Deposit Requests (user top-up via QR + screenshot upload)
export const depositRequests = pgTable("deposit_requests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  amount: integer("amount").notNull(), // in cents
  method: text("method").notNull().default("gcash"),
  referenceNumber: text("reference_number"),
  screenshotData: text("screenshot_data"), // base64 image data
  screenshotMime: text("screenshot_mime"), // "image/jpeg" etc
  status: text("status").notNull().default("pending"), // "pending", "confirmed", "declined"
  adminId: integer("admin_id").references(() => users.id),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at").defaultNow(),
  processedAt: timestamp("processed_at"),
});

export const depositRequestsRelations = relations(depositRequests, ({ one }) => ({
  user: one(users, { fields: [depositRequests.userId], references: [users.id] }),
  admin: one(users, { fields: [depositRequests.adminId], references: [users.id] }),
}));

// Vendor Applications (for the "Become a Vendor" QR bond flow)
export const vendorApplications = pgTable("vendor_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  shopName: text("shop_name").notNull(),
  shopDescription: text("shop_description"),
  logoUrl: text("logo_url"),
  maxProductPrice: integer("max_product_price").notNull(), // in cents
  screenshotData: text("screenshot_data"), // base64
  screenshotMime: text("screenshot_mime"),
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  adminId: integer("admin_id").references(() => users.id),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at").defaultNow(),
  processedAt: timestamp("processed_at"),
});

export const vendorApplicationsRelations = relations(vendorApplications, ({ one }) => ({
  user: one(users, { fields: [vendorApplications.userId], references: [users.id] }),
  admin: one(users, { fields: [vendorApplications.adminId], references: [users.id] }),
}));

// VIP Subscriptions
export const vipSubscriptions = pgTable("vip_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id).notNull(),
  cost: integer("cost").notNull(),
  durationDays: integer("duration_days").notNull(),
  startedAt: timestamp("started_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
});

// ─── Insert Schemas ───────────────────────────────────────────────────────────
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, walletBalance: true, role: true, isVip: true, vipExpiresAt: true });
export const insertCategorySchema = createInsertSchema(categories).omit({ id: true });
export const insertProductSchema = createInsertSchema(products).omit({ id: true, createdAt: true });
export const insertOrderSchema = createInsertSchema(orders).omit({ id: true, createdAt: true, orderId: true, buyerConfirmedAt: true });
export const insertReviewSchema = createInsertSchema(reviews).omit({ id: true, createdAt: true });
export const insertVendorSchema = createInsertSchema(vendors).omit({ id: true, createdAt: true, walletBalance: true, pendingBalance: true });
export const insertDisputeSchema = createInsertSchema(disputes).omit({ id: true, createdAt: true, adminNote: true, status: true });
export const insertFeaturedListingSchema = createInsertSchema(featuredListings).omit({ id: true, startedAt: true });
export const insertWithdrawalRequestSchema = createInsertSchema(withdrawalRequests).omit({ id: true, createdAt: true, processedAt: true, status: true, adminNote: true });
export const insertDepositRequestSchema = createInsertSchema(depositRequests).omit({ id: true, createdAt: true, processedAt: true, status: true, adminId: true, adminNote: true });
export const insertDisputeMessageSchema = createInsertSchema(disputeMessages).omit({ id: true, createdAt: true });
export const insertOrderMessageSchema = createInsertSchema(orderMessages).omit({ id: true, createdAt: true });
export const insertVendorAdminMessageSchema = createInsertSchema(vendorAdminMessages).omit({ id: true, createdAt: true });
export const insertVendorApplicationSchema = createInsertSchema(vendorApplications).omit({ id: true, createdAt: true, processedAt: true, status: true, adminId: true, adminNote: true });

// ─── Types ────────────────────────────────────────────────────────────────────
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Vendor = typeof vendors.$inferSelect;
export type InsertVendor = z.infer<typeof insertVendorSchema>;
export type Category = typeof categories.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Product = typeof products.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Order = typeof orders.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type OrderItem = typeof orderItems.$inferSelect;
export type WalletTransaction = typeof walletTransactions.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type Dispute = typeof disputes.$inferSelect;
export type InsertDispute = z.infer<typeof insertDisputeSchema>;
export type FeaturedListing = typeof featuredListings.$inferSelect;
export type InsertFeaturedListing = z.infer<typeof insertFeaturedListingSchema>;
export type DisputeMessage = typeof disputeMessages.$inferSelect;
export type OrderMessage = typeof orderMessages.$inferSelect;
export type VendorAdminMessage = typeof vendorAdminMessages.$inferSelect;
export type WithdrawalRequest = typeof withdrawalRequests.$inferSelect;
export type InsertWithdrawalRequest = z.infer<typeof insertWithdrawalRequestSchema>;
export type DepositRequest = typeof depositRequests.$inferSelect;
export type InsertDepositRequest = z.infer<typeof insertDepositRequestSchema>;
export type VendorApplication = typeof vendorApplications.$inferSelect;
export type InsertVendorApplication = z.infer<typeof insertVendorApplicationSchema>;
export type VendorApplicationWithUser = VendorApplication & { user: { id: number; username: string } };

// ─── API Contract Types ───────────────────────────────────────────────────────
export type LoginRequest = z.infer<typeof insertUserSchema>;
export type RegisterRequest = z.infer<typeof insertUserSchema>;
export type AdminWalletUpdateRequest = { amount: number; type: 'credit' | 'debit'; description: string };
export type CreateProductRequest = InsertProduct;
export type UpdateProductRequest = Partial<InsertProduct>;
export type CreateCategoryRequest = InsertCategory;
export type UpdateCategoryRequest = Partial<InsertCategory>;
export type CartItem = { productId: number; quantity: number };
export type CheckoutRequest = { shippingAddress: string; shippingMethod: string; items: CartItem[] };
export type UpdateOrderStatusRequest = { status: string; trackingNumber?: string };
export type ProductWithCategory = Product & { category: Category | null; vendor: Vendor | null };
export type OrderWithDetails = Order & { items: (OrderItem & { product: Product })[], user: User };
export type ReviewWithUser = Review & { user: { id: number, username: string } };
export type DashboardStats = { totalSales: number; totalUsers: number; totalOrders: number; totalVendors: number; lowStockProducts: Product[]; totalPendingBalance: number; totalVendorWallet: number; pendingOrdersCount: number; pendingWithdrawals: number; pendingDeposits: number; pendingVendorApplications: number; };
export type VendorWithUser = Vendor & { user: User };
export type WithdrawalRequestWithVendor = WithdrawalRequest & { vendor: Vendor & { user: User } };
export type DisputeWithDetails = Dispute & { user: User; order?: Order };
export type DisputeMessageWithUser = DisputeMessage & { user: { id: number; username: string; role: string } };
export type OrderMessageWithUser = OrderMessage & { user: { id: number; username: string } };
export type VendorAdminMessageWithUser = VendorAdminMessage & { user: { id: number; username: string } };
export type DepositRequestWithUser = DepositRequest & { user: { id: number; username: string } };

// Community Chat (global public chat between all users)
export const communityMessages = pgTable("community_messages", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});
export const communityMessagesRelations = relations(communityMessages, ({ one }) => ({
  user: one(users, { fields: [communityMessages.userId], references: [users.id] }),
}));
export type CommunityMessage = typeof communityMessages.$inferSelect;
export type CommunityMessageWithUser = CommunityMessage & { user: { id: number; username: string } };

// Site Configuration (single-row settings table)
export const siteConfig = pgTable("site_config", {
  id: serial("id").primaryKey(),
  siteName: text("site_name").notNull().default("Cubesandseas"),
  siteTagline: text("site_tagline"),
  logoUrl: text("logo_url"),
  logoData: text("logo_data"),
  logoMime: text("logo_mime"),
  footerCopyright: text("footer_copyright"),
  collectionLabel: text("collection_label"),
  gcashNumber: text("gcash_number"),
  mayaNumber: text("maya_number"),
  gcashQrData: text("gcash_qr_data"),
  gcashQrMime: text("gcash_qr_mime"),
  mayaQrData: text("maya_qr_data"),
  mayaQrMime: text("maya_qr_mime"),
  shippingMethods: text("shipping_methods"),
  vendorCommissionRate: integer("vendor_commission_rate").notNull().default(15),
  updatedAt: timestamp("updated_at").defaultNow(),
});
export type SiteConfig = typeof siteConfig.$inferSelect;

// Announcement Slides (popup carousel shown on first visit)
export const announcementSlides = pgTable("announcement_slides", {
  id: serial("id").primaryKey(),
  imageData: text("image_data").notNull(),
  imageMime: text("image_mime").notNull().default("image/jpeg"),
  linkUrl: text("link_url"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});
export type AnnouncementSlide = typeof announcementSlides.$inferSelect;

// Featured pricing tiers (in cents)
export const FEATURED_PRICING: Record<number, number> = {
  1: 9900,   // $0.99
  3: 24900,  // $2.49
  6: 44900,  // $4.49
};

// Home Sections — admin-configurable carousel sections displayed on the homepage
export const homeSections = pgTable("home_sections", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  type: text("type").notNull().default("all_products"), // "all_products" | "vendor" | "featured" | "vendors" | "members"
  vendorId: integer("vendor_id").references(() => vendors.id),
  sortOrder: integer("sort_order").notNull().default(0),
  isVisible: boolean("is_visible").notNull().default(true),
  isProtected: boolean("is_protected").notNull().default(false),
  cols: integer("cols").notNull().default(4),
  rows: integer("rows").notNull().default(2),
  mobileCols: integer("mobile_cols").notNull().default(2),
  mobileRows: integer("mobile_rows").notNull().default(2),
  speed: integer("speed").notNull().default(2500),
  randomizeInterval: integer("randomize_interval").notNull().default(0), // minutes; 0 = disabled
  scrollMode: text("scroll_mode").notNull().default('auto'), // 'auto' | 'static' | 'on_new'
  hideControls: boolean("hide_controls").notNull().default(false),
  hideControlsMobile: boolean("hide_controls_mobile").notNull().default(true),
  tileGlow: boolean("tile_glow").notNull().default(false),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const homeSectionsRelations = relations(homeSections, ({ one }) => ({
  vendor: one(vendors, { fields: [homeSections.vendorId], references: [vendors.id] }),
}));

export const insertHomeSectionSchema = createInsertSchema(homeSections).omit({ id: true, createdAt: true });
export type InsertHomeSection = z.infer<typeof insertHomeSectionSchema>;
export type HomeSection = typeof homeSections.$inferSelect;

