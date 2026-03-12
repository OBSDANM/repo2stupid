import { useState, useRef } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCategories } from "@/hooks/use-shop";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit2, Star, StarOff, Trash2, Link, Upload, X, ImageIcon, Wallet, Search, RotateCcw, AlertTriangle, ChevronDown, ChevronUp, CheckCircle2, XCircle } from "lucide-react";
import { FEATURED_PRICING } from "@shared/schema";

const FEATURED_COST = FEATURED_PRICING[1];

export default function VendorProducts() {
  const qc = useQueryClient();
  const { data: products, isLoading } = useQuery<any[]>({
    queryKey: ['/api/vendor/products'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/products', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to fetch products");
      return res.json();
    }
  });
  const { data: deletedProducts, isLoading: isLoadingDeleted } = useQuery<any[]>({
    queryKey: ['/api/vendor/products/deleted'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/products/deleted', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to fetch deleted products");
      return res.json();
    }
  });
  const { data: dashboard } = useQuery<any>({
    queryKey: ['/api/vendor/dashboard'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/dashboard', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    }
  });
  const { data: categories } = useCategories();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [imageMode, setImageMode] = useState<'url' | 'upload'>('url');
  const [imagePreview, setImagePreview] = useState<string>("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [trashExpanded, setTrashExpanded] = useState(true);
  const [form, setForm] = useState({
    name: "", slug: "", description: "", price: "", stock: "",
    sku: "", imageUrl: "", categoryId: "", isFeatured: false
  });

  const walletBalance: number = dashboard?.vendor?.walletBalance ?? 0;
  const canAffordFeatured = walletBalance >= FEATURED_COST;

  const invalidateProducts = () => {
    qc.invalidateQueries({ queryKey: ['/api/vendor/products'] });
    qc.invalidateQueries({ queryKey: ['/api/vendor/products/deleted'] });
    qc.invalidateQueries({ queryKey: ['/api/products'] });
    qc.invalidateQueries({ queryKey: ['/api/vendor/dashboard'] });
  };

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/vendor/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), credentials: 'include' });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: invalidateProducts,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: any) => {
      const res = await fetch(`/api/vendor/products/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), credentials: 'include' });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/vendor/products'] });
      qc.invalidateQueries({ queryKey: ['/api/products'] });
      qc.invalidateQueries({ queryKey: ['/api/vendor/dashboard'] });
      qc.invalidateQueries({ queryKey: ['/api/featured'] });
    },
  });

  const softDeleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/vendor/products/${id}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
    },
    onSuccess: invalidateProducts,
  });

  const restoreMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/vendor/products/${id}/restore`, { method: 'PUT', credentials: 'include' });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      invalidateProducts();
      toast({ title: "Product restored", description: "The product is now active again." });
    },
    onError: (err: any) => toast({ title: "Restore failed", description: err.message, variant: "destructive" }),
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/vendor/products/${id}/permanent`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
    },
    onSuccess: () => {
      invalidateProducts();
      toast({ title: "Product permanently deleted" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const resetForm = () => {
    setForm({ name: "", slug: "", description: "", price: "", stock: "", sku: "", imageUrl: "", categoryId: "", isFeatured: false });
    setImageMode('url');
    setImagePreview("");
    setUploadFile(null);
    setEditingProduct(null);
  };

  const handleEdit = (p: any) => {
    setEditingId(p.id);
    setEditingProduct(p);
    setForm({ name: p.name, slug: p.slug, description: p.description, price: (p.price / 100).toString(), stock: p.stock.toString(), sku: p.sku, imageUrl: p.imageUrl || "", categoryId: p.categoryId?.toString() || "", isFeatured: p.isFeatured || false });
    setImageMode('url');
    setImagePreview(p.imageUrl || "");
    setUploadFile(null);
    setIsOpen(true);
  };

  const handleAdd = () => {
    setEditingId(null);
    resetForm();
    setIsOpen(true);
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Move "${name}" to trash? You can restore it later.`)) return;
    try {
      await softDeleteMutation.mutateAsync(id);
      toast({ title: "Moved to trash", description: "You can restore it from the Recently Deleted section." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handlePermanentDelete = async (id: number, name: string) => {
    if (!confirm(`Permanently delete "${name}"? This cannot be undone.`)) return;
    permanentDeleteMutation.mutate(id);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const uploadImage = async (): Promise<string | null> => {
    if (!uploadFile) return form.imageUrl || null;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', uploadFile);
      const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
      if (!res.ok) throw new Error("Upload failed");
      const { url } = await res.json();
      return url;
    } catch (err: any) {
      toast({ title: "Image upload failed", description: err.message, variant: "destructive" });
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let imageUrl = form.imageUrl || null;
      if (imageMode === 'upload' && uploadFile) {
        const uploaded = await uploadImage();
        if (!uploaded) return;
        imageUrl = uploaded;
      }
      const payload: any = {
        name: form.name, slug: form.slug, description: form.description,
        price: Math.round(parseFloat(form.price) * 100),
        stock: parseInt(form.stock), sku: form.sku,
        imageUrl,
        categoryId: form.categoryId ? parseInt(form.categoryId) : null,
        isActive: true
      };
      if (editingId) {
        payload.isFeatured = form.isFeatured;
        await updateMutation.mutateAsync({ id: editingId, ...payload });
        toast({ title: "Product updated" });
      } else {
        await createMutation.mutateAsync(payload);
        toast({ title: "Product created" });
      }
      setIsOpen(false);
      resetForm();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const toggleFeatured = async (p: any) => {
    const enablingFeatured = !p.isFeatured;
    try {
      await updateMutation.mutateAsync({ id: p.id, isFeatured: !p.isFeatured });
      toast({ title: enablingFeatured ? "Product featured!" : "Removed from featured" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const toggleActive = async (p: any) => {
    try {
      await updateMutation.mutateAsync({ id: p.id, isActive: !p.isActive });
      toast({ title: p.isActive ? "Product deactivated" : "Product activated" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending || uploading;
  const isCurrentlyFeatured = editingProduct?.isFeatured || false;
  // Disable only if no product selected; wallet check is enforced server-side (vendor may have an active listing from a prior purchase)
  const featuredToggleDisabled = !editingId;
  const shortfall = Math.max(0, FEATURED_COST - walletBalance);

  // Search filter
  const q = searchQuery.trim().toLowerCase();
  const filteredProducts = products?.filter(p =>
    !q ||
    p.name.toLowerCase().includes(q) ||
    p.sku.toLowerCase().includes(q) ||
    p.slug.toLowerCase().includes(q) ||
    (p.description && p.description.toLowerCase().includes(q)) ||
    (p.category?.name && p.category.name.toLowerCase().includes(q))
  ) ?? [];

  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <VendorLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex justify-between items-start flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold">My Products</h1>
            <p className="text-muted-foreground text-sm">Manage your listings. Feature products from the table or edit dialog.</p>
          </div>
          <Dialog open={isOpen} onOpenChange={v => { setIsOpen(v); if (!v) resetForm(); }}>
            <DialogTrigger asChild>
              <Button onClick={handleAdd} className="rounded-xl" data-testid="button-add-product">
                <Plus className="w-4 h-4 mr-2" /> Add Product
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{editingId ? "Edit Product" : "Add Product"}</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Name</label>
                    <Input required className="bg-background" value={form.name} onChange={e => setForm({ ...form, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-') })} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Slug</label>
                    <Input required className="bg-background" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Price (PHP)</label>
                    <Input required type="number" step="0.01" min="0" className="bg-background" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Stock</label>
                    <Input required type="number" min="0" className="bg-background" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">SKU</label>
                    <Input required className="bg-background" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Category</label>
                    <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}>
                      <option value="">No Category</option>
                      {categories?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>

                {/* Image section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Product Image</label>
                    <div className="flex gap-1 p-0.5 bg-secondary rounded-lg">
                      <button type="button" onClick={() => { setImageMode('url'); setUploadFile(null); setImagePreview(form.imageUrl); }}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${imageMode === 'url' ? 'bg-background shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
                        <Link className="w-3 h-3" /> URL
                      </button>
                      <button type="button" onClick={() => { setImageMode('upload'); setForm(f => ({ ...f, imageUrl: '' })); }}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${imageMode === 'upload' ? 'bg-background shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
                        <Upload className="w-3 h-3" /> Upload
                      </button>
                    </div>
                  </div>

                  {imageMode === 'url' ? (
                    <div className="flex gap-2">
                      <Input className="bg-background flex-1" placeholder="https://..." value={form.imageUrl}
                        onChange={e => { setForm({ ...form, imageUrl: e.target.value }); setImagePreview(e.target.value); }} />
                      {form.imageUrl && (
                        <button type="button" onClick={() => { setForm(f => ({ ...f, imageUrl: '' })); setImagePreview(''); }} className="text-muted-foreground hover:text-foreground p-2">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div>
                      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                      <button type="button" onClick={() => fileRef.current?.click()}
                        className="w-full border-2 border-dashed border-border rounded-xl p-4 flex flex-col items-center gap-2 text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors">
                        <Upload className="w-5 h-5" />
                        {uploadFile ? <span className="font-medium text-foreground">{uploadFile.name}</span> : <span>Click to choose an image (max 5MB)</span>}
                      </button>
                    </div>
                  )}

                  {imagePreview ? (
                    <div className="flex items-center gap-3 p-2 bg-secondary/40 border border-border rounded-xl">
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-secondary shrink-0">
                        <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" onError={() => setImagePreview('')} />
                      </div>
                      <div>
                        <p className="text-xs font-medium">Image preview</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">This is how your product image will appear.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 p-2 bg-secondary/20 border border-dashed border-border rounded-xl">
                      <div className="w-14 h-14 rounded-lg bg-secondary/40 flex items-center justify-center shrink-0">
                        <ImageIcon className="w-6 h-6 text-muted-foreground/40" />
                      </div>
                      <p className="text-xs text-muted-foreground">No image selected</p>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Description</label>
                  <Textarea required className="bg-background" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                </div>

                {/* Featured toggle */}
                {editingId ? (
                  <div className={`p-3 rounded-xl border transition-colors ${featuredToggleDisabled && !isCurrentlyFeatured ? 'bg-secondary/30 border-border opacity-60' : 'bg-yellow-500/5 border-yellow-500/20'}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium flex items-center gap-2">
                          <Star className={`w-4 h-4 ${form.isFeatured ? 'text-yellow-400 fill-yellow-400' : 'text-yellow-400'}`} />
                          Mark as Featured
                        </p>
                        {isCurrentlyFeatured ? (
                          <p className="text-xs text-yellow-400/80 mt-0.5">Currently featured. Toggle off to remove from spotlight.</p>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {form.isFeatured
                              ? `Will be featured on save. Costs ${formatPHP(FEATURED_COST)}/day if no active slot.`
                              : `Costs ${formatPHP(FEATURED_COST)}/day · Wallet: ${formatPHP(walletBalance)}`}
                          </p>
                        )}
                      </div>
                      <button type="button" disabled={featuredToggleDisabled}
                        onClick={() => { if (featuredToggleDisabled) return; setForm(f => ({ ...f, isFeatured: !f.isFeatured })); }}
                        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus-visible:outline-none ml-3 ${featuredToggleDisabled ? 'cursor-not-allowed bg-secondary' : form.isFeatured ? 'cursor-pointer bg-yellow-500' : 'cursor-pointer bg-secondary'}`}
                        data-testid="toggle-featured">
                        <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform ${form.isFeatured ? 'translate-x-5' : 'translate-x-0'}`} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 p-3 bg-secondary/20 border border-dashed border-border rounded-xl text-xs text-muted-foreground">
                    <Star className="w-4 h-4 text-yellow-400/50 shrink-0" />
                    <span>You can feature this product after creating it. Go to <strong>Featured</strong> to purchase a slot.</span>
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={isPending}>
                  {isPending ? "Saving..." : (editingId ? "Save Changes" : "Add Product")}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats bar */}
        {products && products.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Total", value: products.length, color: "text-foreground" },
              { label: "Active", value: products.filter(p => p.isActive).length, color: "text-green-400" },
              { label: "Featured", value: products.filter(p => p.isFeatured).length, color: "text-yellow-400" },
              { label: "Out of Stock", value: products.filter(p => p.stock === 0).length, color: "text-destructive" },
            ].map(s => (
              <div key={s.label} className="bg-card border border-border rounded-xl p-4 text-center">
                <p className={`text-2xl font-display font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Search bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            className="pl-9 bg-card border-border"
            placeholder="Search by name, SKU, category, description..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            data-testid="input-product-search"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Products table */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Featured</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : filteredProducts.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  {searchQuery ? (
                    <div className="space-y-2">
                      <Search className="w-8 h-8 mx-auto opacity-30" />
                      <p>No products match <span className="font-medium text-foreground">"{searchQuery}"</span></p>
                      <button onClick={() => setSearchQuery("")} className="text-sm text-primary hover:underline">Clear search</button>
                    </div>
                  ) : (
                    <div>
                      <Plus className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>No products yet. Add your first product above.</p>
                    </div>
                  )}
                </TableCell></TableRow>
              ) : filteredProducts.map(p => (
                <TableRow key={p.id} className="border-border" data-testid={`row-product-${p.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                        {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" alt={p.name} /> : <ImageIcon className="w-4 h-4 text-muted-foreground/40" />}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{p.name}</p>
                        <p className="text-[10px] text-muted-foreground">{p.slug}</p>
                        {p.category && <p className="text-[10px] text-primary/70">{p.category.name}</p>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">{p.sku}</TableCell>
                  <TableCell className="font-semibold">{formatPHP(p.price)}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 rounded text-xs font-bold ${p.stock > 10 ? 'bg-primary/10 text-primary' : p.stock > 0 ? 'bg-yellow-500/10 text-yellow-400' : 'bg-destructive/10 text-destructive'}`}>{p.stock}</span>
                  </TableCell>
                  <TableCell>
                    <button
                      onClick={() => toggleActive(p)}
                      disabled={updateMutation.isPending}
                      title={p.isActive ? "Click to deactivate" : "Click to activate"}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                        p.isActive
                          ? 'bg-green-500/15 text-green-400 border-green-500/30 hover:bg-green-500/25'
                          : 'bg-secondary text-muted-foreground border-border hover:border-green-500/30 hover:text-green-400'
                      }`}
                      data-testid={`button-toggle-active-${p.id}`}
                    >
                      {p.isActive
                        ? <><CheckCircle2 className="w-3 h-3" /> Active</>
                        : <><XCircle className="w-3 h-3" /> Inactive</>
                      }
                    </button>
                  </TableCell>
                  <TableCell>
                    {p.isFeatured ? (
                      <button onClick={() => toggleFeatured(p)} disabled={updateMutation.isPending}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border bg-yellow-500/15 text-yellow-400 border-yellow-500/30 hover:bg-yellow-500/25 transition-colors"
                        data-testid={`button-toggle-featured-${p.id}`}>
                        <Star className="w-3 h-3 fill-yellow-400" /> Featured
                      </button>
                    ) : (
                      <button onClick={() => toggleFeatured(p)} disabled={updateMutation.isPending}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-border text-muted-foreground hover:border-yellow-500/30 hover:text-yellow-400 transition-colors"
                        data-testid={`button-toggle-featured-${p.id}`}>
                        <StarOff className="w-3 h-3" /> Off
                      </button>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-1 justify-end">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(p)} data-testid={`button-edit-product-${p.id}`}><Edit2 className="w-4 h-4" /></Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(p.id, p.name)} disabled={softDeleteMutation.isPending} data-testid={`button-delete-product-${p.id}`}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Search results count */}
        {searchQuery && products && products.length > 0 && (
          <p className="text-xs text-muted-foreground -mt-4">
            Showing {filteredProducts.length} of {products.length} product{products.length !== 1 ? 's' : ''}
          </p>
        )}

        {/* Recently Deleted section */}
        <div className="border border-border rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setTrashExpanded(v => !v)}
            className="w-full flex items-center justify-between px-5 py-4 bg-secondary/40 hover:bg-secondary/60 transition-colors"
            data-testid="button-toggle-trash"
          >
            <div className="flex items-center gap-2.5">
              <Trash2 className="w-4 h-4 text-muted-foreground" />
              <span className="font-medium text-sm">Recently Deleted</span>
              {deletedProducts && deletedProducts.length > 0 && (
                <span className="bg-destructive/15 text-destructive text-xs font-semibold px-2 py-0.5 rounded-full">
                  {deletedProducts.length}
                </span>
              )}
            </div>
            {trashExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </button>

          {trashExpanded && (
            <div className="bg-card">
              {isLoadingDeleted ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>
              ) : !deletedProducts || deletedProducts.length === 0 ? (
                <div className="py-10 text-center text-muted-foreground">
                  <Trash2 className="w-8 h-8 mx-auto mb-2 opacity-20" />
                  <p className="text-sm">No recently deleted products.</p>
                  <p className="text-xs mt-1">Products you delete will appear here for recovery.</p>
                </div>
              ) : (
                <>
                  <div className="px-5 py-3 border-b border-border bg-destructive/5">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-yellow-400" />
                      Deleted products are hidden from your shop. Restore them to make them visible again, or permanently delete them.
                    </p>
                  </div>
                  <Table>
                    <TableHeader className="bg-secondary/30">
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Deleted</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {deletedProducts.map(p => (
                        <TableRow key={p.id} className="border-border opacity-75 hover:opacity-100 transition-opacity" data-testid={`row-deleted-product-${p.id}`}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center overflow-hidden shrink-0 grayscale">
                                {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" alt={p.name} /> : <ImageIcon className="w-4 h-4 text-muted-foreground/40" />}
                              </div>
                              <div>
                                <p className="font-medium text-sm line-through text-muted-foreground">{p.name}</p>
                                <p className="text-[10px] text-muted-foreground/60">{p.slug}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-sm text-muted-foreground/60">{p.sku}</TableCell>
                          <TableCell className="text-muted-foreground">{formatPHP(p.price)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{p.deletedAt ? formatDate(p.deletedAt) : '—'}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex gap-1 justify-end">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 rounded-lg text-xs"
                                onClick={() => restoreMutation.mutate(p.id)}
                                disabled={restoreMutation.isPending}
                                data-testid={`button-restore-product-${p.id}`}
                              >
                                <RotateCcw className="w-3 h-3 mr-1" /> Restore
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:bg-destructive/10"
                                onClick={() => handlePermanentDelete(p.id, p.name)}
                                disabled={permanentDeleteMutation.isPending}
                                data-testid={`button-permanent-delete-product-${p.id}`}
                                title="Permanently delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </VendorLayout>
  );
}
