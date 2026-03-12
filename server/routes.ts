import type { Express, Request, Response, NextFunction } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, hashPassword, comparePasswords } from "./auth";
import passport from "passport";
import { randomUUID } from "crypto";
import { FEATURED_PRICING } from "@shared/schema";
import multer from "multer";
import path from "path";
import fs from "fs";
import express from "express";

const uploadsDir = path.resolve("public/uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ message: "Unauthorized" });
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated() && req.user.role === 'admin') return next();
  res.status(401).json({ message: "Unauthorized" });
}

async function requireVendor(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
  if (req.user.role === 'admin') return next();
  if (req.user.role === 'vendor') {
    const vendor = await storage.getVendorByUserId(req.user.id);
    if (vendor) { (req as any).vendor = vendor; return next(); }
  }
  res.status(403).json({ message: "Forbidden: Vendor access required" });
}

function requireExchanger(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated() && (req.user.role === 'exchanger' || req.user.role === 'admin')) return next();
  res.status(401).json({ message: 'Unauthorized' });
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  setupAuth(app);

  // Serve uploaded product images
  app.use('/uploads', express.static(uploadsDir));

  // Public shipping methods endpoint
  const DEFAULT_SHIPPING_METHODS = [
    { id: "standard", name: "Standard", description: "3-5 Working Days", fee: 15000 },
    { id: "express", name: "Express", description: "Next Day Delivery", fee: 30000 },
  ];
  app.get('/api/shipping-methods', async (_req, res) => {
    try {
      const config = await storage.getSiteConfig();
      if (config?.shippingMethods) {
        return res.json(JSON.parse(config.shippingMethods));
      }
      res.json(DEFAULT_SHIPPING_METHODS);
    } catch { res.json(DEFAULT_SHIPPING_METHODS); }
  });

  // Image upload endpoint (vendors + admins)
  app.post('/api/upload', requireAuth, upload.single('image'), (req, res) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const url = `/uploads/${req.file.filename}`;
    res.json({ url });
  });

  // Auto-confirm shipped orders every 5 minutes (background job)
  setInterval(() => {
    storage.autoConfirmShippedOrders().catch(console.error);
  }, 5 * 60 * 1000);

  // ─── Auth Routes ──────────────────────────────────────────────────────────
  app.post(api.auth.register.path, async (req, res, next) => {
    try {
      const input = api.auth.register.input.parse(req.body);
      const existing = await storage.getUserByUsername(input.username);
      if (existing) return res.status(400).json({ message: "Username already exists" });
      const hashedPassword = await hashPassword(input.password);
      const isFirstUser = (await storage.getAllUsers()).length === 0;
      const user = await storage.createUser({ ...input, password: hashedPassword, role: isFirstUser ? "admin" : "user" });
      req.login(user, (err) => { if (err) return next(err); res.status(201).json(user); });
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else next(err);
    }
  });

  app.post(api.auth.login.path, (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) return res.status(401).json(info || { message: "Invalid credentials" });
      req.login(user, (err) => { if (err) return next(err); res.status(200).json(user); });
    })(req, res, next);
  });

  app.post(api.auth.logout.path, (req, res, next) => {
    req.logout((err) => { if (err) return next(err); res.status(200).json({ message: "Logged out" }); });
  });

  app.get(api.auth.me.path, (req, res) => {
    if (req.isAuthenticated()) res.status(200).json(req.user);
    else res.status(401).json({ message: "Not logged in" });
  });

  // ─── Public Endpoints ─────────────────────────────────────────────────────
  app.get(api.products.list.path, async (req, res) => {
    const prods = await storage.getProducts();
    res.status(200).json(prods);
  });
  app.get(api.products.get.path, async (req, res) => {
    const product = await storage.getProductBySlug(req.params.slug);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.status(200).json(product);
  });
  app.get(api.categories.list.path, async (req, res) => {
    res.status(200).json(await storage.getCategories());
  });
  app.get(api.vendors.list.path, async (req, res) => {
    res.status(200).json(await storage.getAllVendors());
  });
  app.get(api.vendors.get.path, async (req, res) => {
    const vendor = await storage.getVendorById(Number(req.params.id));
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });
    res.status(200).json(vendor);
  });

  // ─── Order Routes ─────────────────────────────────────────────────────────
  app.post(api.orders.create.path, requireAuth, async (req, res) => {
    try {
      const input = api.orders.create.input.parse(req.body);
      const user = req.user!;
      let subtotal = 0;
      const items = [];
      for (const item of input.items) {
        const product = await storage.getProductById(item.productId);
        if (!product) throw new Error(`Product ${item.productId} not found`);
        if (product.stock < item.quantity) throw new Error(`${product.name} is out of stock`);
        subtotal += product.price * item.quantity;
        items.push({ productId: product.id, quantity: item.quantity, priceAtTime: product.price, vendorId: product.vendorId ?? undefined });
      }
      const siteConf = await storage.getSiteConfig();
      let shippingMethods = DEFAULT_SHIPPING_METHODS;
      try { if (siteConf?.shippingMethods) shippingMethods = JSON.parse(siteConf.shippingMethods); } catch {}
      const shippingMethod = shippingMethods.find((m: any) => m.id === input.shippingMethod);
      const shippingFee = shippingMethod ? shippingMethod.fee : (shippingMethods[0]?.fee ?? 15000);
      const vipDiscount = user.isVip ? Math.round(subtotal * 0.05) : 0;
      const totalAmount = subtotal + shippingFee - vipDiscount;
      if (user.walletBalance < totalAmount) return res.status(402).json({ message: "Insufficient wallet balance." });
      const orderId = `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;
      await storage.updateUserWallet(user.id, -totalAmount);
      await storage.addWalletTransaction({ userId: user.id, amount: -totalAmount, type: "order", description: `Order ${orderId}` });
      const order = await storage.createOrder({
        orderId, userId: user.id, subtotal, shippingFee, tax: 0, discount: vipDiscount, totalAmount,
        status: "pending", shippingAddress: input.shippingAddress, shippingMethod: input.shippingMethod
      }, items);
      res.status(201).json(order);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  app.get(api.orders.myOrders.path, requireAuth, async (req, res) => {
    res.status(200).json(await storage.getMyOrders(req.user!.id));
  });

  // Buyer confirms delivery
  app.post('/api/orders/:id/confirm-delivery', requireAuth, async (req, res) => {
    try {
      const orderId = Number(req.params.id);
      const updated = await storage.confirmDelivery(orderId, req.user!.id);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Order Messages (buyer <-> vendor chat)
  app.get('/api/orders/:id/messages', requireAuth, async (req, res) => {
    try {
      const orderId = Number(req.params.id);
      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });
      const user = req.user!;
      const isOwner = order.userId === user.id;
      const isAdmin = user.role === 'admin';
      let isVendor = false;
      if (user.role === 'vendor') {
        const vendor = await storage.getVendorByUserId(user.id);
        if (vendor) isVendor = (order as any).items?.some((i: any) => i.vendorId === vendor.id);
      }
      if (!isOwner && !isAdmin && !isVendor) return res.status(403).json({ message: "Forbidden" });
      res.status(200).json(await storage.getOrderMessages(orderId));
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  app.post('/api/orders/:id/messages', requireAuth, async (req, res) => {
    try {
      const orderId = Number(req.params.id);
      const { message } = z.object({ message: z.string().min(1) }).parse(req.body);
      const user = req.user!;
      const order = await storage.getOrder(orderId);
      if (!order) return res.status(404).json({ message: "Order not found" });
      const isOwner = order.userId === user.id;
      const isAdmin = user.role === 'admin';
      let senderRole = 'buyer';
      if (isAdmin) { senderRole = 'admin'; }
      else if (user.role === 'vendor') {
        const vendor = await storage.getVendorByUserId(user.id);
        if (vendor && (order as any).items?.some((i: any) => i.vendorId === vendor.id)) senderRole = 'vendor';
        else if (!isOwner) return res.status(403).json({ message: "Forbidden" });
      } else if (!isOwner) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const msg = await storage.createOrderMessage({ orderId, userId: user.id, senderRole, message });
      res.status(201).json(msg);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // ─── Wallet ───────────────────────────────────────────────────────────────
  app.get(api.wallet.history.path, requireAuth, async (req, res) => {
    res.status(200).json(await storage.getWalletHistory(req.user!.id));
  });

  // ─── Deposit Requests ─────────────────────────────────────────────────────
  app.post('/api/deposits', requireAuth, async (req, res) => {
    try {
      const { amount, screenshotData, screenshotMime, method, referenceNumber } = z.object({
        amount: z.number().int().positive(),
        screenshotData: z.string().optional(),
        screenshotMime: z.string().optional(),
        method: z.string().optional(),
        referenceNumber: z.string().optional()
      }).parse(req.body);
      const deposit = await storage.createDepositRequest(req.user!.id, amount, screenshotData, screenshotMime, method, referenceNumber);
      res.status(201).json(deposit);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  app.get('/api/deposits/me', requireAuth, async (req, res) => {
    res.status(200).json(await storage.getUserDepositRequests(req.user!.id));
  });

  // ─── Disputes ─────────────────────────────────────────────────────────────
  app.post(api.disputes.create.path, requireAuth, async (req, res) => {
    try {
      const input = z.object({ orderId: z.number().optional(), title: z.string().min(1), description: z.string().min(1) }).parse(req.body);
      const dispute = await storage.createDispute({ ...input, userId: req.user!.id });
      res.status(201).json(dispute);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.get(api.disputes.myDisputes.path, requireAuth, async (req, res) => {
    res.status(200).json(await storage.getUserDisputes(req.user!.id));
  });

  app.get('/api/disputes/:id/messages', requireAuth, async (req, res) => {
    res.status(200).json(await storage.getDisputeMessages(Number(req.params.id)));
  });
  app.post('/api/disputes/:id/messages', requireAuth, async (req, res) => {
    try {
      const disputeId = Number(req.params.id);
      const { message } = z.object({ message: z.string().min(1) }).parse(req.body);
      const user = req.user!;
      let senderRole = 'buyer';
      if (user.role === 'admin') senderRole = 'admin';
      else if (user.role === 'vendor') senderRole = 'vendor';
      const msg = await storage.createDisputeMessage({ disputeId, userId: user.id, senderRole, message });
      res.status(201).json(msg);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // ─── VIP ──────────────────────────────────────────────────────────────────
  app.post(api.vip.subscribe.path, requireAuth, async (req, res) => {
    try {
      const { plan } = z.object({ plan: z.enum(['monthly', 'quarterly', 'annual']) }).parse(req.body);
      const costs: Record<string, number> = { monthly: 29900, quarterly: 79900, annual: 299900 };
      const days: Record<string, number> = { monthly: 30, quarterly: 90, annual: 365 };
      const cost = costs[plan];
      const user = req.user!;
      if (user.walletBalance < cost) return res.status(402).json({ message: "Insufficient wallet balance." });
      await storage.updateUserWallet(user.id, -cost);
      await storage.addWalletTransaction({ userId: user.id, amount: -cost, type: "vip", description: `VIP ${plan} subscription` });
      const updated = await storage.grantVip(user.id, days[plan]);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // ─── Featured Listings ────────────────────────────────────────────────────
  app.get('/api/featured', async (req, res) => {
    res.status(200).json(await storage.getActiveFeaturedProducts());
  });

  app.post('/api/vendor/featured', requireVendor, async (req, res) => {
    try {
      const { productId, durationDays } = z.object({ productId: z.number(), durationDays: z.number().min(1).max(6) }).parse(req.body);
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const cost = FEATURED_PRICING[durationDays];
      if (!cost) return res.status(400).json({ message: "Invalid duration" });
      const product = await storage.getProductById(productId);
      if (!product) return res.status(404).json({ message: "Product not found" });
      if (req.user!.role !== 'admin' && product.vendorId !== vendor.id) return res.status(403).json({ message: "Not your product" });
      const listing = await storage.purchaseFeaturedListing(vendor.id, productId, durationDays, cost);
      res.status(201).json(listing);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  app.get('/api/admin/featured', requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getFeaturedListings());
  });
  app.post('/api/admin/featured', requireAdmin, async (req, res) => {
    try {
      const { productId } = z.object({ productId: z.number() }).parse(req.body);
      const listing = await storage.grantLifetimeFeatured(productId);
      res.status(201).json(listing);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.delete('/api/admin/featured/:id', requireAdmin, async (req, res) => {
    try {
      await storage.deactivateFeaturedListing(Number(req.params.id));
      res.status(204).send();
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // ─── Vendor Panel Routes ──────────────────────────────────────────────────
  app.get(api.vendor.dashboard.path, requireVendor, async (req, res) => {
    const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
    if (!vendor) return res.status(403).json({ message: "Not a vendor" });
    const stats = await storage.getVendorDashboardStats(vendor.id);
    const user = await storage.getUser(req.user!.id);
    res.status(200).json({ vendor, ...stats, userWalletBalance: user?.walletBalance ?? 0 });
  });

  // Transfer between personal wallet and vendor wallet (bidirectional)
  app.post('/api/vendor/wallet/transfer', requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const { direction, amount } = z.object({
        direction: z.enum(['to_vendor', 'to_user']),
        amount: z.number().int().positive()
      }).parse(req.body);
      const user = await storage.getUser(req.user!.id);
      if (!user) return res.status(404).json({ message: "User not found" });

      if (direction === 'to_vendor') {
        // Personal wallet → Vendor wallet
        if (user.walletBalance < amount) return res.status(402).json({ message: "Insufficient personal wallet balance." });
        await storage.updateUserWallet(user.id, -amount);
        await storage.updateVendorWallet(vendor.id, amount);
        const phpStr = `₱${(amount / 100).toFixed(2)}`;
        await storage.addWalletTransaction({ userId: user.id, amount: -amount, type: 'transfer', description: `Deposited ${phpStr} from personal wallet to vendor wallet` });
        await storage.addWalletTransaction({ userId: user.id, amount, type: 'transfer', description: `Vendor wallet funded ${phpStr} from personal wallet` });
      } else {
        // Vendor wallet → Personal wallet
        if (vendor.walletBalance < amount) return res.status(402).json({ message: "Insufficient vendor wallet balance." });
        await storage.updateVendorWallet(vendor.id, -amount);
        await storage.updateUserWallet(user.id, amount);
        const phpStr = `₱${(amount / 100).toFixed(2)}`;
        await storage.addWalletTransaction({ userId: user.id, amount: -amount, type: 'transfer', description: `Transferred ${phpStr} from vendor wallet to personal wallet` });
        await storage.addWalletTransaction({ userId: user.id, amount, type: 'transfer', description: `Personal wallet received ${phpStr} from vendor wallet` });
      }
      res.status(200).json({ ok: true });
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      res.status(400).json({ message: String(err) });
    }
  });

  app.get(api.vendor.products.path, requireVendor, async (req, res) => {
    const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
    if (!vendor) return res.status(403).json({ message: "Not a vendor" });
    res.status(200).json(await storage.getVendorProducts(vendor.id));
  });

  app.post(api.vendor.createProduct.path, requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const input = api.vendor.createProduct.input.parse(req.body);
      if (vendor.maxProductPrice && input.price > vendor.maxProductPrice) {
        return res.status(400).json({ message: `Price cannot exceed your max product price cap of ₱${(vendor.maxProductPrice / 100).toFixed(2)}` });
      }
      // New products are never featured on creation — vendors must purchase a featured slot separately
      const product = await storage.createProduct({ ...input, vendorId: vendor.id, isFeatured: false } as any);
      res.status(201).json(product);
    } catch (err) {
      const msg = String(err);
      if (msg.includes('products_sku_vendor_unique')) return res.status(400).json({ message: "You already have a product with that SKU. Please use a unique SKU for each product." });
      if (msg.includes('products_slug_vendor_unique')) return res.status(400).json({ message: "You already have a product with that name/slug. Please use a different name." });
      res.status(400).json({ message: msg });
    }
  });

  app.put(api.vendor.updateProduct.path, requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const product = await storage.getProductById(Number(req.params.id));
      if (!product || product.vendorId !== vendor.id) return res.status(403).json({ message: "Forbidden" });
      if (vendor.maxProductPrice && req.body.price && req.body.price > vendor.maxProductPrice) {
        return res.status(400).json({ message: `Price cannot exceed your max product price cap of ₱${(vendor.maxProductPrice / 100).toFixed(2)}` });
      }
      const { isFeatured, ...rest } = req.body;
      // If vendor is trying to feature a product that is not yet featured
      if (isFeatured === true && !product.isFeatured) {
        // Check if there is already a valid (non-expired) featured listing — if so, re-enable for free
        const activeListing = await storage.getActiveFeaturedListingForProduct(product.id);
        if (activeListing) {
          // Re-enable without charging — the purchase window hasn't expired
          rest.isFeatured = true;
        } else {
          // No valid listing — charge the wallet
          const cost = FEATURED_PRICING[1];
          if (vendor.walletBalance < cost) {
            return res.status(402).json({ message: `Insufficient wallet balance. You need at least ₱${(cost / 100).toFixed(2)} to feature a product.` });
          }
          await storage.purchaseFeaturedListing(vendor.id, product.id, 1, cost);
          // purchaseFeaturedListing → createFeaturedListing already sets isFeatured: true on the product
        }
      } else if (isFeatured === false && product.isFeatured) {
        // Just unfeature — no charge
        rest.isFeatured = false;
      }
      // Only call updateProduct if there are fields left to update (prevents "no values to set" crash)
      let updated;
      if (Object.keys(rest).length > 0) {
        updated = await storage.updateProduct(Number(req.params.id), rest);
      } else {
        updated = await storage.getProductById(Number(req.params.id));
      }
      res.status(200).json(updated);
    } catch (err) {
      const msg = String(err);
      if (msg.includes('products_sku_vendor_unique')) return res.status(400).json({ message: "You already have a product with that SKU. Please use a unique SKU for each product." });
      if (msg.includes('products_slug_vendor_unique')) return res.status(400).json({ message: "You already have a product with that name/slug. Please use a different name." });
      res.status(400).json({ message: msg });
    }
  });

  // Soft delete (move to trash)
  app.delete('/api/vendor/products/:id', requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const product = await storage.getProductById(Number(req.params.id));
      if (!product || product.vendorId !== vendor.id) return res.status(403).json({ message: "Forbidden" });
      await storage.softDeleteProduct(Number(req.params.id));
      res.status(204).send();
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Get trash (deleted products)
  app.get('/api/vendor/products/deleted', requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      res.status(200).json(await storage.getVendorDeletedProducts(vendor.id));
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Restore a soft-deleted product
  app.put('/api/vendor/products/:id/restore', requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const product = await storage.getProductById(Number(req.params.id));
      if (!product || product.vendorId !== vendor.id) return res.status(403).json({ message: "Forbidden" });
      await storage.restoreProduct(Number(req.params.id));
      res.status(200).json({ ok: true });
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Permanent delete
  app.delete('/api/vendor/products/:id/permanent', requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const product = await storage.getProductById(Number(req.params.id));
      if (!product || product.vendorId !== vendor.id) return res.status(403).json({ message: "Forbidden" });
      await storage.permanentDeleteProduct(Number(req.params.id));
      res.status(204).send();
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Vendor withdrawal requests (redesigned)
  app.get('/api/vendor/withdrawals', requireVendor, async (req, res) => {
    const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
    if (!vendor) return res.status(403).json({ message: "Not a vendor" });
    res.status(200).json(await storage.getVendorWithdrawals(vendor.id));
  });
  app.post('/api/vendor/withdrawals', requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const { amount, note, method, phoneNumber } = z.object({
        amount: z.number().int().positive(),
        note: z.string().optional(),
        method: z.enum(['gcash', 'maya']),
        phoneNumber: z.string().min(1)
      }).parse(req.body);
      // Check only available (wallet) balance, not pending
      if (vendor.walletBalance < amount) return res.status(402).json({ message: "Insufficient available wallet balance" });
      // Only one pending request at a time
      const existing = await storage.getVendorWithdrawals(vendor.id);
      if (existing.some((r: any) => r.status === 'pending')) {
        return res.status(400).json({ message: "You already have a pending withdrawal request" });
      }
      const request = await storage.createWithdrawalRequest(vendor.id, amount, { note, method, phoneNumber });
      res.status(201).json(request);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  app.get(api.vendor.orders.path, requireVendor, async (req, res) => {
    const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
    if (!vendor) return res.status(403).json({ message: "Not a vendor" });
    res.status(200).json(await storage.getVendorOrders(vendor.id));
  });

  app.put(api.vendor.updateOrder.path, requireVendor, async (req, res) => {
    try {
      const { status, trackingNumber } = z.object({ status: z.string(), trackingNumber: z.string().optional() }).parse(req.body);
      if (status === 'delivered') return res.status(400).json({ message: "Only buyers can confirm delivery." });
      const updated = await storage.updateOrderStatus(Number(req.params.id), status, trackingNumber);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  app.get('/api/vendor/disputes', requireVendor, async (req, res) => {
    const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
    if (!vendor) return res.status(403).json({ message: "Not a vendor" });
    res.status(200).json(await storage.getVendorDisputes(vendor.id));
  });

  app.get('/api/vendor/chat', requireVendor, async (req, res) => {
    const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
    if (!vendor) return res.status(403).json({ message: "Not a vendor" });
    res.status(200).json(await storage.getVendorAdminMessages(vendor.id));
  });
  app.post('/api/vendor/chat', requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const { message } = z.object({ message: z.string().min(1) }).parse(req.body);
      const msg = await storage.createVendorAdminMessage({ vendorId: vendor.id, userId: req.user!.id, senderRole: 'vendor', message });
      res.status(201).json(msg);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // ─── Become a Vendor (QR bond application flow) ───────────────────────────
  app.post('/api/become-vendor', requireAuth, async (req, res) => {
    try {
      const user = req.user!;
      if (user.role === 'vendor' || user.role === 'admin') {
        return res.status(400).json({ message: "Already a vendor" });
      }
      const { shopName, shopDescription, logoUrl, maxProductPrice, screenshotData, screenshotMime } = z.object({
        shopName: z.string().min(1),
        shopDescription: z.string().optional(),
        logoUrl: z.string().optional().or(z.literal('')),
        maxProductPrice: z.number().int().positive(), // in cents
        screenshotData: z.string().optional(),
        screenshotMime: z.string().optional(),
      }).parse(req.body);

      // Check if already has a vendor record
      const existingVendor = await storage.getVendorByUserId(user.id);
      if (existingVendor) return res.status(400).json({ message: "Vendor account already exists" });

      // Check if already has a pending application
      const existingApp = await storage.getUserVendorApplication(user.id);
      if (existingApp && existingApp.status === 'pending') {
        return res.status(400).json({ message: "You already have a pending vendor application" });
      }

      // Create a vendor application (pending approval)
      const application = await storage.createVendorApplication({
        userId: user.id, shopName,
        shopDescription: shopDescription || undefined,
        logoUrl: logoUrl || undefined,
        maxProductPrice,
        screenshotData: screenshotData || undefined,
        screenshotMime: screenshotMime || undefined,
      });

      res.status(201).json(application);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // Get current user's vendor application status
  app.get('/api/become-vendor/status', requireAuth, async (req, res) => {
    const app = await storage.getUserVendorApplication(req.user!.id);
    res.json(app || null);
  });

  // ─── Admin Routes ─────────────────────────────────────────────────────────
  app.get(api.admin.dashboard.path, requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getDashboardStats());
  });

  app.get(api.admin.users.path, requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getAllUsers());
  });

  app.put(api.admin.updateUserRole.path, requireAdmin, async (req, res) => {
    try {
      const { role } = z.object({ role: z.string() }).parse(req.body);
      const userId = Number(req.params.userId);
      const updated = await storage.updateUserRole(userId, role);
      if (role === 'vendor') {
        const existing = await storage.getVendorByUserId(userId);
        if (!existing) {
          const user = await storage.getUser(userId);
          await storage.createVendor({ userId, shopName: `${user?.username ?? 'vendor'}'s Shop`, isActive: true } as any);
        }
      }
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  app.delete('/api/admin/users/:userId', requireAdmin, async (req, res) => {
    try {
      const userId = Number(req.params.userId);
      if (userId === req.user!.id) return res.status(400).json({ message: "Cannot delete yourself" });
      await storage.deleteUser(userId);
      res.status(204).send();
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  app.post(api.admin.updateWallet.path, requireAdmin, async (req, res) => {
    try {
      const input = api.admin.updateWallet.input.parse(req.body);
      const userId = Number(req.params.userId);
      const targetUser = await storage.getUser(userId);
      if (!targetUser) return res.status(404).json({ message: "User not found" });
      const amountToApply = input.type === "credit" ? input.amount : -input.amount;
      if (input.type === "debit" && targetUser.walletBalance < input.amount) return res.status(400).json({ message: "User does not have enough balance" });
      const updatedUser = await storage.updateUserWallet(userId, amountToApply);
      await storage.addWalletTransaction({ userId, amount: amountToApply, type: input.type, description: input.description, adminId: req.user!.id });
      res.status(200).json(updatedUser);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(500).json({ message: "Internal Error" });
    }
  });

  app.post(api.admin.vip.grant.path, requireAdmin, async (req, res) => {
    try {
      const { durationDays } = z.object({ durationDays: z.number() }).parse(req.body);
      const updated = await storage.grantVip(Number(req.params.userId), durationDays);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  app.get('/api/admin/transactions', requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getAllWalletTransactions());
  });

  // Admin: Deposit requests
  app.get('/api/admin/deposits', requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getAllDepositRequests());
  });
  app.post('/api/admin/deposits/:id/process', requireAdmin, async (req, res) => {
    try {
      const { status, adminNote } = z.object({
        status: z.enum(['confirmed', 'declined']),
        adminNote: z.string().optional()
      }).parse(req.body);
      const updated = await storage.processDepositRequest(Number(req.params.id), status, req.user!.id, adminNote);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Admin Vendors
  app.get(api.admin.vendors.list.path, requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getAllVendors());
  });
  app.post(api.admin.vendors.create.path, requireAdmin, async (req, res) => {
    try {
      const input = api.admin.vendors.create.input.parse(req.body);
      const vendor = await storage.createVendor(input);
      res.status(201).json(vendor);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.put(api.admin.vendors.update.path, requireAdmin, async (req, res) => {
    try {
      const input = api.admin.vendors.update.input.parse(req.body);
      const vendor = await storage.updateVendor(Number(req.params.id), input);
      res.status(200).json(vendor);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.post('/api/admin/vendors/:id/deactivate', requireAdmin, async (req, res) => {
    try {
      const vendor = await storage.deactivateVendor(Number(req.params.id));
      res.status(200).json(vendor);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.post('/api/admin/vendors/:id/activate', requireAdmin, async (req, res) => {
    try {
      const vendor = await storage.activateVendor(Number(req.params.id));
      res.status(200).json(vendor);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.post(api.admin.vendors.updateWallet.path, requireAdmin, async (req, res) => {
    try {
      const { amount, type, description } = z.object({ amount: z.number().min(1), type: z.enum(['credit', 'debit']), description: z.string() }).parse(req.body);
      const vendorId = Number(req.params.id);
      const vendor = await storage.getVendorById(vendorId);
      if (!vendor) return res.status(404).json({ message: "Vendor not found" });
      const amountToApply = type === "credit" ? amount : -amount;
      const updated = await storage.updateVendorWallet(vendorId, amountToApply);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Admin Products
  app.post(api.admin.products.create.path, requireAdmin, async (req, res) => {
    try {
      const input = api.admin.products.create.input.parse(req.body);
      const product = await storage.createProduct(input as any);
      res.status(201).json(product);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.put(api.admin.products.update.path, requireAdmin, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { isFeatured, ...rest } = req.body;
      const updateData: any = {};
      if (rest.name !== undefined) updateData.name = rest.name;
      if (rest.slug !== undefined) updateData.slug = rest.slug;
      if (rest.description !== undefined) updateData.description = rest.description;
      if (rest.price !== undefined) updateData.price = Number(rest.price);
      if (rest.stock !== undefined) updateData.stock = Number(rest.stock);
      if (rest.sku !== undefined) updateData.sku = rest.sku;
      if ('imageUrl' in rest) updateData.imageUrl = rest.imageUrl ?? null;
      if ('categoryId' in rest) updateData.categoryId = rest.categoryId != null ? Number(rest.categoryId) : null;
      if ('vendorId' in rest) updateData.vendorId = rest.vendorId != null ? Number(rest.vendorId) : null;
      if (rest.isActive !== undefined) updateData.isActive = Boolean(rest.isActive);
      if (isFeatured !== undefined) updateData.isFeatured = Boolean(isFeatured);
      if (Object.keys(updateData).length === 0) return res.status(400).json({ message: "No fields to update" });
      const product = await storage.updateProduct(id, updateData);
      if (!product) return res.status(404).json({ message: "Product not found" });
      res.status(200).json(product);
    } catch (err) {
      console.error("Admin product update error:", err);
      res.status(400).json({ message: String(err) });
    }
  });
  app.delete(api.admin.products.delete.path, requireAdmin, async (req, res) => {
    try {
      await storage.deleteProduct(Number(req.params.id));
      res.status(204).send();
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Admin Categories
  app.post(api.admin.categories.create.path, requireAdmin, async (req, res) => {
    try {
      const input = api.admin.categories.create.input.parse(req.body);
      const category = await storage.createCategory(input);
      res.status(201).json(category);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.delete(api.admin.categories.delete.path, requireAdmin, async (req, res) => {
    try {
      await storage.deleteCategory(Number(req.params.id));
      res.status(204).send();
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.post('/api/admin/categories/reorder', requireAdmin, async (req, res) => {
    try {
      const { orderedIds } = z.object({ orderedIds: z.array(z.number()) }).parse(req.body);
      await storage.reorderCategories(orderedIds);
      res.status(200).json({ success: true });
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Admin: withdrawal requests
  app.get('/api/admin/withdrawals', requireAdmin, async (req, res) => {
    try {
      res.status(200).json(await storage.getAllWithdrawalRequests());
    } catch (err) {
      console.error("getAllWithdrawalRequests error:", err);
      res.status(500).json({ message: "Failed to load withdrawal requests" });
    }
  });
  app.post('/api/admin/withdrawals/:id/process', requireAdmin, async (req, res) => {
    try {
      const { status, adminNote } = z.object({
        status: z.enum(['sent', 'completed', 'rejected']),
        adminNote: z.string().optional()
      }).parse(req.body);
      const updated = await storage.processWithdrawalRequest(Number(req.params.id), status as any, adminNote);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Admin Orders
  app.get(api.admin.orders.list.path, requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getAllOrders());
  });
  app.put(api.admin.orders.update.path, requireAdmin, async (req, res) => {
    try {
      const input = api.admin.orders.update.input.parse(req.body);
      const updated = await storage.updateOrderStatus(Number(req.params.id), input.status, input.trackingNumber);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Admin: all vendor chats
  app.get('/api/admin/vendor-chats', requireAdmin, async (req, res) => {
    const vendorIds = await storage.getAllVendorChats();
    const vendors = await Promise.all(vendorIds.map(id => storage.getVendorById(id)));
    res.status(200).json(vendors.filter(Boolean));
  });
  app.get('/api/admin/vendor-chat-previews', requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getVendorChatPreviews());
  });
  app.get('/api/admin/vendor-chat/:vendorId', requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getVendorAdminMessages(Number(req.params.vendorId)));
  });
  app.post('/api/admin/vendor-chat/:vendorId', requireAdmin, async (req, res) => {
    try {
      const vendorId = Number(req.params.vendorId);
      const { message } = z.object({ message: z.string().min(1) }).parse(req.body);
      const msg = await storage.createVendorAdminMessage({ vendorId, userId: req.user!.id, senderRole: 'admin', message });
      res.status(201).json(msg);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // Admin: Disputes
  app.get(api.admin.disputes.list.path, requireAdmin, async (req, res) => {
    res.status(200).json(await storage.getDisputes());
  });
  app.put(api.admin.disputes.update.path, requireAdmin, async (req, res) => {
    try {
      const { status, adminNote } = z.object({ status: z.string(), adminNote: z.string().optional() }).parse(req.body);
      const updated = await storage.updateDispute(Number(req.params.id), status, adminNote);
      res.status(200).json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // ─── Reviews ──────────────────────────────────────────────────────────────
  app.get('/api/products/:slug/reviews', async (req, res) => {
    const product = await storage.getProductBySlug(req.params.slug);
    if (!product) return res.status(404).json({ message: "Product not found" });
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const result = await storage.getProductReviews(product.id, page, 5);
    res.status(200).json(result);
  });

  app.post('/api/reviews', requireAuth, async (req, res) => {
    try {
      const { productId, rating, comment } = z.object({ productId: z.number(), rating: z.number().int().min(1).max(5), comment: z.string().min(1) }).parse(req.body);
      const user = req.user!;
      // Gate: only buyers with a delivered order containing this product can review
      const deliveredIds = await storage.getUserDeliveredProductIds(user.id);
      if (!deliveredIds.includes(productId)) {
        return res.status(403).json({ message: "You can only review products you have purchased and received." });
      }
      const alreadyReviewed = await storage.hasUserReviewedProduct(user.id, productId);
      if (alreadyReviewed) return res.status(400).json({ message: "You have already reviewed this product." });
      const review = await storage.createReview({ userId: user.id, productId, rating, comment });
      res.status(201).json(review);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // Check if current user can review a product
  app.get('/api/reviews/can-review/:productId', requireAuth, async (req, res) => {
    const productId = Number(req.params.productId);
    const userId = req.user!.id;
    const deliveredIds = await storage.getUserDeliveredProductIds(userId);
    const canReview = deliveredIds.includes(productId);
    const alreadyReviewed = canReview ? await storage.hasUserReviewedProduct(userId, productId) : false;
    res.json({ canReview, alreadyReviewed });
  });

  // ─── Vendor Profile ────────────────────────────────────────────────────────
  app.get('/api/vendor/profile', requireVendor, async (req, res) => {
    const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
    if (!vendor) return res.status(403).json({ message: "Not a vendor" });
    const full = await storage.getVendorById(vendor.id);
    res.json(full);
  });

  app.patch('/api/vendor/profile', requireVendor, async (req, res) => {
    try {
      const vendor = (req as any).vendor || await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: "Not a vendor" });
      const { shopName, shopDescription, logoUrl, username, cardTextColor, cardBgColor, cardBorderRadius, modalBgColor, modalAccentColor } = z.object({
        shopName: z.string().min(1).optional(),
        shopDescription: z.string().optional(),
        logoUrl: z.string().optional(),
        username: z.string().min(3).optional(),
        cardTextColor: z.string().nullable().optional(),
        cardBgColor: z.string().nullable().optional(),
        cardBorderRadius: z.number().int().min(0).max(99).nullable().optional(),
        modalBgColor: z.string().nullable().optional(),
        modalAccentColor: z.string().nullable().optional(),
      }).parse(req.body);

      if (username) {
        const existing = await storage.getUserByUsername(username);
        if (existing && existing.id !== req.user!.id) return res.status(400).json({ message: "Username already taken" });
        await storage.updateUsername(req.user!.id, username);
      }

      const updated = await storage.updateVendorProfile(vendor.id, { shopName, shopDescription, logoUrl, cardTextColor, cardBgColor, cardBorderRadius, modalBgColor, modalAccentColor });
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // ─── Public Vendor Profile ─────────────────────────────────────────────────
  app.get('/api/vendors/:id/profile', async (req, res) => {
    const profile = await storage.getVendorPublicProfile(Number(req.params.id));
    if (!profile) return res.status(404).json({ message: "Vendor not found" });
    res.json(profile);
  });

  // ─── Public Vendor Stats ────────────────────────────────────────────────────

  // ─── Vendor: Ping (update lastSeen) ────────────────────────────────────────
  app.post('/api/vendor/ping', requireAuth, async (req, res) => {
    try {
      const vendor = await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(403).json({ message: 'Not a vendor' });
      await storage.updateVendorLastSeen(vendor.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ message: String(err) });
    }
  });
  app.get('/api/vendors/:id/stats', async (req, res) => {
    const stats = await storage.getVendorStats(Number(req.params.id));
    res.json(stats);
  });

  // ─── Become a Vendor (QR bond flow) ───────────────────────────────────────
  // Replace old become-vendor route with application-based flow
  // Old route removed above; now handled separately

  // ─── Admin: Username change ────────────────────────────────────────────────
  app.patch('/api/admin/users/:userId/username', requireAdmin, async (req, res) => {
    try {
      const { username } = z.object({ username: z.string().min(3) }).parse(req.body);
      const userId = Number(req.params.userId);
      const existing = await storage.getUserByUsername(username);
      if (existing && existing.id !== userId) return res.status(400).json({ message: "Username already taken" });
      const updated = await storage.updateUsername(userId, username);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // Admin: change own username (same endpoint but self)
  app.patch('/api/users/me/username', requireAuth, async (req, res) => {
    try {
      const { username } = z.object({ username: z.string().min(3) }).parse(req.body);
      const existing = await storage.getUserByUsername(username);
      if (existing && existing.id !== req.user!.id) return res.status(400).json({ message: "Username already taken" });
      const updated = await storage.updateUsername(req.user!.id, username);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  app.patch('/api/users/me/password', requireAuth, async (req, res) => {
    try {
      const { currentPassword, newPassword } = z.object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(6),
      }).parse(req.body);
      const user = await storage.getUser(req.user!.id);
      if (!user) return res.status(404).json({ message: 'User not found' });
      const valid = await comparePasswords(currentPassword, user.password);
      if (!valid) return res.status(400).json({ message: 'Current password is incorrect' });
      const hashed = await hashPassword(newPassword);
      await storage.updatePassword(req.user!.id, hashed);
      res.json({ message: 'Password updated successfully' });
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // ─── Admin: Remove VIP ─────────────────────────────────────────────────────
  app.delete('/api/admin/users/:userId/vip', requireAdmin, async (req, res) => {
    try {
      const updated = await storage.removeVip(Number(req.params.userId));
      res.json(updated);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // ─── Admin: Delete vendor ──────────────────────────────────────────────────
  app.delete('/api/admin/vendors/:id', requireAdmin, async (req, res) => {
    try {
      await storage.deleteVendor(Number(req.params.id));
      res.status(204).send();
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });
  app.get('/api/admin/vendors/deleted', requireAdmin, async (req, res) => {
    res.json(await storage.getDeletedVendors());
  });
  app.post('/api/admin/vendors/:id/restore', requireAdmin, async (req, res) => {
    try {
      const vendor = await storage.restoreVendor(Number(req.params.id));
      res.status(200).json(vendor);
    } catch (err) {
      res.status(400).json({ message: String(err) });
    }
  });

  // ─── Admin: Vendor Applications ───────────────────────────────────────────
  app.get('/api/admin/vendor-applications', requireAdmin, async (req, res) => {
    res.json(await storage.getVendorApplications());
  });
  app.post('/api/admin/vendor-applications/:id/process', requireAdmin, async (req, res) => {
    try {
      const { status, adminNote } = z.object({
        status: z.enum(['approved', 'rejected']),
        adminNote: z.string().optional()
      }).parse(req.body);
      const updated = await storage.processVendorApplication(Number(req.params.id), status, req.user!.id, adminNote);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // ─── Admin: Fix create product error response ──────────────────────────────
  // Already handled above. The useAdminCreateProduct hook will be fixed on frontend.

  // ─── Notification Counts ──────────────────────────────────────────────────
  app.get('/api/admin/notification-counts', requireAdmin, async (_req, res) => {
    res.json(await storage.getAdminNotificationCounts());
  });

  app.get('/api/vendor/notification-counts', requireVendor, async (req, res) => {
    const vendor = (req as any).vendor ?? await storage.getVendorByUserId(req.user!.id);
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });
    res.json(await storage.getVendorNotificationCounts(vendor.id));
  });

  app.get('/api/vendor/transactions', requireVendor, async (req, res) => {
    try {
      const history = await storage.getWalletHistory(req.user!.id);
      res.json(history);
    } catch (err) {
      res.status(500).json({ message: String(err) });
    }
  });

  // ─── Vendor Bond ──────────────────────────────────────────────────────────
  app.post('/api/vendor/bond/increase', requireVendor, async (req, res) => {
    try {
      const { amountCents } = z.object({ amountCents: z.number().int().min(100) }).parse(req.body);
      const vendor = (req as any).vendor ?? await storage.getVendorByUserId(req.user!.id);
      if (!vendor) return res.status(404).json({ message: "Vendor not found" });
      const updated = await storage.vendorIncreaseBond(vendor.id, amountCents);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // ─── Admin: Set Vendor Max Price ───────────────────────────────────────────
  app.patch('/api/admin/vendors/:id/max-price', requireAdmin, async (req, res) => {
    try {
      const { maxProductPrice } = z.object({ maxProductPrice: z.number().int().min(0) }).parse(req.body);
      const updated = await storage.updateVendorMaxPrice(Number(req.params.id), maxProductPrice);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // ─── Community Chat ────────────────────────────────────────────────────────
  const CHAT_COOLDOWN_MS = 10_000;
  const chatCooldowns = new Map<number, number>();

  app.get('/api/community/chat', async (_req, res) => {
    const messages = await storage.getCommunityMessages();
    res.json(messages);
  });

  app.post('/api/community/chat', requireAuth, async (req, res) => {
    try {
      const u = req.user!;
      const userRecord = await storage.getUser(u.id);
      if (userRecord?.chatMuted) return res.status(403).json({ message: "You have been muted from community chat." });
      if (u.role === 'user' && (userRecord?.walletBalance ?? 0) < 500) {
        return res.status(403).json({ message: "You need a minimum balance of ₱5.00 to use community chat." });
      }
      if (u.role !== 'admin') {
        const lastMsg = chatCooldowns.get(u.id) ?? 0;
        const elapsed = Date.now() - lastMsg;
        if (elapsed < CHAT_COOLDOWN_MS) {
          const retryAfter = Math.ceil((CHAT_COOLDOWN_MS - elapsed) / 1000);
          return res.status(429).json({ message: `Please wait ${retryAfter}s before sending another message.`, retryAfter });
        }
      }
      const { message } = z.object({ message: z.string().min(1).max(500) }).parse(req.body);
      if (u.role !== 'admin') chatCooldowns.set(u.id, Date.now());
      const msg = await storage.createCommunityMessage(u.id, message);
      res.json(msg);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(500).json({ message: String(err) });
    }
  });

  app.delete('/api/admin/community/messages/:id', requireAdmin, async (req, res) => {
    await storage.deleteCommunityMessage(Number(req.params.id));
    res.json({ ok: true });
  });

  app.delete('/api/admin/community/clear', requireAdmin, async (_req, res) => {
    await storage.clearAllCommunityMessages();
    chatCooldowns.clear();
    res.json({ ok: true });
  });

  app.post('/api/admin/community/mute', requireAdmin, async (req, res) => {
    try {
      const { userId, muted } = z.object({ userId: z.number().int(), muted: z.boolean() }).parse(req.body);
      await storage.setChatMuted(userId, muted);
      res.json({ ok: true });
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(500).json({ message: String(err) });
    }
  });

  // ─── Announcement Slides ───────────────────────────────────────────────────
  app.get('/api/announcements', async (_req, res) => {
    const slides = await storage.getAnnouncementSlides();
    res.json(slides);
  });

  app.get('/api/admin/announcements', requireAdmin, async (_req, res) => {
    const slides = await storage.getAllAnnouncementSlides();
    res.json(slides);
  });

  app.post('/api/admin/announcements', requireAdmin, async (req, res) => {
    try {
      const input = z.object({
        imageData: z.string().min(1),
        imageMime: z.string().default('image/jpeg'),
        linkUrl: z.string().url().nullable().optional(),
        sortOrder: z.number().int().default(0),
      }).parse(req.body);
      const slide = await storage.createAnnouncementSlide(input);
      res.json(slide);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(500).json({ message: String(err) });
    }
  });

  app.patch('/api/admin/announcements/:id', requireAdmin, async (req, res) => {
    try {
      const input = z.object({
        linkUrl: z.string().url().nullable().optional(),
        sortOrder: z.number().int().optional(),
        isActive: z.boolean().optional(),
        imageData: z.string().optional(),
        imageMime: z.string().optional(),
      }).parse(req.body);
      const slide = await storage.updateAnnouncementSlide(Number(req.params.id), input);
      res.json(slide);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(500).json({ message: String(err) });
    }
  });

  app.delete('/api/admin/announcements/:id', requireAdmin, async (req, res) => {
    await storage.deleteAnnouncementSlide(Number(req.params.id));
    res.json({ ok: true });
  });

  // ─── Site Config ──────────────────────────────────────────────────────────
  app.get('/api/site-config', async (_req, res) => {
    const config = await storage.getSiteConfig();
    res.json(config);
  });

  app.patch('/api/admin/site-config', requireAdmin, async (req, res) => {
    try {
      const data = z.object({
        siteName: z.string().min(1).optional(),
        siteTagline: z.string().nullable().optional(),
        logoUrl: z.string().nullable().optional(),
        logoData: z.string().nullable().optional(),
        logoMime: z.string().nullable().optional(),
        footerCopyright: z.string().nullable().optional(),
        collectionLabel: z.string().nullable().optional(),
        gcashNumber: z.string().nullable().optional(),
        mayaNumber: z.string().nullable().optional(),
        gcashQrData: z.string().nullable().optional(),
        gcashQrMime: z.string().nullable().optional(),
        mayaQrData: z.string().nullable().optional(),
        mayaQrMime: z.string().nullable().optional(),
        shippingMethods: z.string().nullable().optional(),
        vendorCommissionRate: z.number().int().min(0).max(100).optional(),
      }).parse(req.body);
      const updated = await storage.updateSiteConfig(data);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(500).json({ message: String(err) });
    }
  });

  // ─── Public Members ──────────────────────────────────────────────────────
  app.get('/api/members', async (_req, res) => {
    try { res.json(await storage.getAllMembers()); }
    catch (err) { res.status(500).json({ message: String(err) }); }
  });

  // ─── Exchanger Routes ─────────────────────────────────────────────────────
  app.get('/api/exchanger/deposits', requireExchanger, async (_req, res) => {
    try { res.json(await storage.getAllDepositRequests()); }
    catch (err) { res.status(500).json({ message: String(err) }); }
  });

  app.post('/api/exchanger/deposits/:id/process', requireExchanger, async (req, res) => {
    try {
      const { status, adminNote } = z.object({
        status: z.enum(['confirmed', 'declined']),
        adminNote: z.string().optional()
      }).parse(req.body);
      const updated = await storage.processDepositRequest(Number(req.params.id), status, req.user!.id, adminNote);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  // ─── Home Sections (public) ───────────────────────────────────────────────
  app.get('/api/home-sections', async (_req, res) => {
    const sections = await storage.getVisibleHomeSections();
    res.json(sections);
  });

  // ─── Home Sections (admin) ────────────────────────────────────────────────
  app.get('/api/admin/home-sections', requireAdmin, async (_req, res) => {
    const sections = await storage.getHomeSections();
    res.json(sections);
  });

  app.post('/api/admin/home-sections', requireAdmin, async (req, res) => {
    try {
      const { insertHomeSectionSchema } = await import('@shared/schema');
      const data = insertHomeSectionSchema.parse(req.body);
      const section = await storage.createHomeSection(data);
      res.json(section);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  app.patch('/api/admin/home-sections/:id', requireAdmin, async (req, res) => {
    try {
      const { insertHomeSectionSchema } = await import('@shared/schema');
      const data = insertHomeSectionSchema.partial().parse(req.body);
      const section = await storage.updateHomeSection(Number(req.params.id), data);
      res.json(section);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.errors[0].message });
      else res.status(400).json({ message: String(err) });
    }
  });

  app.delete('/api/admin/home-sections/:id', requireAdmin, async (req, res) => {
    try {
      await storage.deleteHomeSection(Number(req.params.id));
      res.json({ ok: true });
    } catch (err: any) {
      res.status(400).json({ message: err.message });
    }
  });

  app.get('/api/admin/home-sections/trash', requireAdmin, async (_req, res) => {
    const sections = await storage.getTrashedHomeSections();
    res.json(sections);
  });

  app.post('/api/admin/home-sections/:id/restore', requireAdmin, async (req, res) => {
    const section = await storage.restoreHomeSection(Number(req.params.id));
    res.json(section);
  });

  app.delete('/api/admin/home-sections/:id/permanent', requireAdmin, async (req, res) => {
    try {
      await storage.permanentDeleteHomeSection(Number(req.params.id));
      res.json({ ok: true });
    } catch (err: any) {
      res.status(400).json({ message: err.message });
    }
  });

    // ─── Seed ─────────────────────────────────────────────────────────────────
  const existing = await storage.getAllUsers();
  if (existing.length === 0) {
    const { hashPassword } = await import("./auth");
    const adminUser = await storage.createUser({ username: "admin", password: await hashPassword("admin123"), role: "admin", walletBalance: 1000000 } as any);
    const cat1 = await storage.createCategory({ name: "Electronics", slug: "electronics" });
    const cat2 = await storage.createCategory({ name: "Accessories", slug: "accessories" });
    await storage.createProduct({ name: "Cubesandseas Wireless Headphones", slug: "cs-wireless-headphones", description: "Premium noise-cancelling wireless headphones in signature dark gray.", categoryId: cat1.id, price: 499900, stock: 50, sku: "CS-HP-001", isFeatured: false, isActive: true, vendorId: null } as any);
    await storage.createProduct({ name: "Minimalist Mechanical Keyboard", slug: "cs-mech-keyboard", description: "A dark monochrome mechanical keyboard perfect for your workstation.", categoryId: cat1.id, price: 350000, stock: 20, sku: "CS-KB-002", isFeatured: false, isActive: true, vendorId: null } as any);
    await storage.createProduct({ name: "Cubesandseas Matte Mousepad", slug: "cs-mousepad", description: "Extra large desk mat with the CS logo.", categoryId: cat2.id, price: 85000, stock: 99, sku: "CS-MP-003", isFeatured: false, isActive: true, vendorId: null } as any);
    console.log("[seed] Admin user created (admin/admin123), 3 products seeded.");
  }

  const allSectionsForSeed = await storage.getAllHomeSectionsIncludingDeleted();
  const protectedSeedSections = [
    { title: 'Featured', type: 'featured', sortOrder: 0, cols: 4, rows: 1, speed: 4000 },
    { title: 'Our Vendors', type: 'vendors', sortOrder: 1, cols: 6, rows: 1, speed: 3000 },
    { title: 'The Collection', type: 'all_products', sortOrder: 2, cols: 4, rows: 2, speed: 2500 },
    { title: 'Our Members', type: 'members', sortOrder: 3, cols: 6, rows: 1, speed: 3000 },
  ];
  for (const seed of protectedSeedSections) {
    const existingProtected = allSectionsForSeed.find(s => s.type === seed.type && s.isProtected);
    if (!existingProtected) {
      if (seed.type === 'all_products') {
        const unprotected = allSectionsForSeed.find(s => s.type === 'all_products' && !s.isProtected && !s.deletedAt);
        if (unprotected) {
          await storage.updateHomeSection(unprotected.id, { isProtected: true, sortOrder: seed.sortOrder });
          console.log("[seed] Migrated 'The Collection' to protected.");
          continue;
        }
      }
      await storage.createHomeSection({ title: seed.title, type: seed.type, vendorId: null, sortOrder: seed.sortOrder, isVisible: true, isProtected: true, cols: seed.cols, rows: seed.rows, speed: seed.speed });
      console.log(`[seed] Created protected section: ${seed.title}`);
    }
  }

  return httpServer;
}
