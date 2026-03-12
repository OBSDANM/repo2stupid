import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useProducts, useCategories } from "@/hooks/use-shop";
import { useAdminCreateProduct, useAdminUpdateProduct, useAdminDeleteProduct, useAdminCreateCategory, useAdminDeleteCategory, useAdminVendors } from "@/hooks/use-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPHP } from "@/lib/utils";
import { Plus, Edit2, Trash2, Tag, GripVertical } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

function SortableCategoryItem({ cat, onDelete }: { cat: any; onDelete: (id: number) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cat.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between px-4 py-2.5 bg-secondary/50 border border-border rounded-lg"
    >
      <div className="flex items-center gap-3">
        <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-1 rounded" data-testid={`handle-cat-${cat.id}`}>
          <GripVertical className="w-4 h-4" />
        </button>
        <span className="font-medium">{cat.name}</span>
      </div>
      <Button
        variant="ghost" size="icon"
        className="text-destructive hover:bg-destructive/10 h-8 w-8"
        onClick={() => onDelete(cat.id)}
        data-testid={`button-delete-cat-${cat.id}`}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
}

export default function AdminProducts() {
  const qc = useQueryClient();
  const { data: products, isLoading } = useProducts();
  const { data: categories } = useCategories();
  const { data: vendors } = useAdminVendors();

  const createProduct = useAdminCreateProduct();
  const updateProduct = useAdminUpdateProduct();
  const deleteProduct = useAdminDeleteProduct();
  const createCategory = useAdminCreateCategory();
  const deleteCategory = useAdminDeleteCategory();

  const { toast } = useToast();

  const [isProductOpen, setIsProductOpen] = useState(false);
  const [isCatOpen, setIsCatOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [catName, setCatName] = useState("");
  const [localCats, setLocalCats] = useState<any[] | null>(null);

  const displayCats = localCats !== null ? localCats : (categories || []);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = displayCats.findIndex((c: any) => c.id === active.id);
    const newIndex = displayCats.findIndex((c: any) => c.id === over.id);
    const reordered = arrayMove(displayCats, oldIndex, newIndex);
    setLocalCats(reordered);

    try {
      await fetch('/api/admin/categories/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: reordered.map((c: any) => c.id) }),
        credentials: 'include'
      });
      qc.invalidateQueries({ queryKey: ['/api/categories'] });
      toast({ title: "Category order saved" });
    } catch {
      toast({ title: "Failed to save order", variant: "destructive" });
      setLocalCats(null);
    }
  };

  const [formData, setFormData] = useState({
    name: "", slug: "", description: "", price: "", stock: "", sku: "",
    imageUrl: "", categoryId: "", vendorId: "", isFeatured: false
  });

  const handleEdit = (product: any) => {
    setEditingId(product.id);
    setFormData({
      name: product.name, slug: product.slug, description: product.description,
      price: (product.price / 100).toString(), stock: product.stock.toString(),
      sku: product.sku, imageUrl: product.imageUrl || "",
      categoryId: product.categoryId?.toString() || "",
      vendorId: product.vendorId?.toString() || "",
      isFeatured: product.isFeatured || false
    });
    setIsProductOpen(true);
  };

  const handleAdd = () => {
    setEditingId(null);
    setFormData({ name: "", slug: "", description: "", price: "", stock: "", sku: "", imageUrl: "", categoryId: "", vendorId: "", isFeatured: false });
    setIsProductOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        name: formData.name, slug: formData.slug, description: formData.description,
        price: Math.round(parseFloat(formData.price) * 100),
        stock: parseInt(formData.stock), sku: formData.sku,
        imageUrl: formData.imageUrl || null,
        categoryId: formData.categoryId ? parseInt(formData.categoryId) : null,
        vendorId: formData.vendorId ? parseInt(formData.vendorId) : null,
        isFeatured: formData.isFeatured, isActive: true
      };
      if (editingId) {
        await updateProduct.mutateAsync({ id: editingId, ...payload });
        toast({ title: "Product updated" });
      } else {
        await createProduct.mutateAsync(payload);
        toast({ title: "Product created" });
      }
      setIsProductOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm("Delete this product?")) {
      try {
        await deleteProduct.mutateAsync(id);
        toast({ title: "Product deleted" });
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      await createCategory.mutateAsync({ name: catName, slug: catName.toLowerCase().replace(/[^a-z0-9]+/g, '-') });
      toast({ title: "Category created" });
      setCatName("");
      setLocalCats(null);
      qc.invalidateQueries({ queryKey: ['/api/categories'] });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await deleteCategory.mutateAsync(id);
      setLocalCats(null);
      toast({ title: "Category deleted" });
    } catch {
      toast({ title: "Cannot delete category with products", variant: "destructive" });
    }
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-display font-bold">Products & Categories</h1>
            <p className="text-muted-foreground">Manage your catalog.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => { setLocalCats(null); setIsCatOpen(true); }} className="rounded-xl border-border" data-testid="button-manage-categories">
              <Tag className="w-4 h-4 mr-2" /> Categories
            </Button>
            <Button onClick={handleAdd} className="rounded-xl" data-testid="button-add-product">
              <Plus className="w-4 h-4 mr-2" /> Add Product
            </Button>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : products?.map((product: any) => (
                <TableRow key={product.id} className="border-border" data-testid={`row-product-${product.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-secondary rounded flex items-center justify-center overflow-hidden">
                        {product.imageUrl ? <img src={product.imageUrl} className="w-full h-full object-cover" /> : <span className="text-[10px] text-muted-foreground">IMG</span>}
                      </div>
                      <div>
                        <span className="font-medium">{product.name}</span>
                        {product.isFeatured && <span className="ml-2 text-[10px] text-yellow-400 bg-yellow-400/10 px-1.5 py-0.5 rounded">Featured</span>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{product.vendor?.shopName || '—'}</TableCell>
                  <TableCell className="text-muted-foreground font-mono text-sm">{product.sku}</TableCell>
                  <TableCell>{formatPHP(product.price)}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 rounded text-xs font-bold ${product.stock > 0 ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'}`}>
                      {product.stock}
                    </span>
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(product)} data-testid={`button-edit-${product.id}`}><Edit2 className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(product.id)} data-testid={`button-delete-${product.id}`}><Trash2 className="w-4 h-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Product Dialog */}
      <Dialog open={isProductOpen} onOpenChange={setIsProductOpen}>
        <DialogContent className="bg-card border-border max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Product" : "Create Product"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Name</label>
                <Input required className="bg-background" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-') })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Slug</label>
                <Input required className="bg-background" value={formData.slug} onChange={e => setFormData({ ...formData, slug: e.target.value })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Price (USD)</label>
                <Input required type="number" step="0.01" className="bg-background" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Stock</label>
                <Input required type="number" className="bg-background" value={formData.stock} onChange={e => setFormData({ ...formData, stock: e.target.value })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">SKU</label>
                <Input required className="bg-background" value={formData.sku} onChange={e => setFormData({ ...formData, sku: e.target.value })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Category</label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.categoryId} onChange={e => setFormData({ ...formData, categoryId: e.target.value })}>
                  <option value="">No Category</option>
                  {displayCats.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Vendor</label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.vendorId} onChange={e => setFormData({ ...formData, vendorId: e.target.value })}>
                  <option value="">No Vendor</option>
                  {vendors?.map((v: any) => <option key={v.id} value={v.id}>{v.shopName}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Image URL</label>
                <Input className="bg-background" placeholder="https://..." value={formData.imageUrl} onChange={e => setFormData({ ...formData, imageUrl: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Textarea required className="bg-background" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={formData.isFeatured} onChange={e => setFormData({ ...formData, isFeatured: e.target.checked })} className="rounded" />
              Mark as Featured
            </label>
            <Button type="submit" className="w-full" disabled={createProduct.isPending || updateProduct.isPending}>Save Product</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Categories Dialog */}
      <Dialog open={isCatOpen} onOpenChange={setIsCatOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle>Manage Categories</DialogTitle>
            <p className="text-xs text-muted-foreground">Drag to reorder — order is reflected on the storefront.</p>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={displayCats.map((c: any) => c.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {displayCats.map((c: any) => (
                    <SortableCategoryItem key={c.id} cat={c} onDelete={handleDeleteCategory} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <Input required className="bg-background flex-1" placeholder="New category name..." value={catName} onChange={e => setCatName(e.target.value)} data-testid="input-category-name" />
              <Button type="submit" disabled={createCategory.isPending} data-testid="button-add-category">
                <Plus className="w-4 h-4 mr-1.5" /> Add
              </Button>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
