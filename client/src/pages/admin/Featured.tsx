import { AdminLayout } from "@/components/AdminLayout";
import { useAdminFeaturedListings, useAdminGrantFeatured, useAdminRemoveFeatured } from "@/hooks/use-admin";
import { useProducts } from "@/hooks/use-shop";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPHP } from "@/lib/utils";
import { Star, Trash2, Plus, Crown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

export default function AdminFeatured() {
  const { data: listings, isLoading } = useAdminFeaturedListings();
  const { data: products } = useProducts();
  const grantFeatured = useAdminGrantFeatured();
  const removeFeatured = useAdminRemoveFeatured();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await grantFeatured.mutateAsync(parseInt(selectedProductId));
      toast({ title: "Lifetime featured granted" });
      setIsOpen(false);
      setSelectedProductId("");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleRemove = async (id: number) => {
    if (!confirm("Remove this featured listing?")) return;
    try {
      await removeFeatured.mutateAsync(id);
      toast({ title: "Featured listing removed" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              <Star className="w-7 h-7 text-yellow-400" /> Featured Products
            </h1>
            <p className="text-muted-foreground">Manage featured product slots. Admin can grant lifetime featuring.</p>
          </div>
          <Button onClick={() => setIsOpen(true)} className="rounded-xl" data-testid="button-grant-featured">
            <Crown className="w-4 h-4 mr-2" /> Grant Lifetime
          </Button>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Cost</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : listings?.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  <Star className="w-8 h-8 mx-auto mb-3 opacity-40" />
                  No featured listings yet.
                </TableCell></TableRow>
              ) : listings?.map((listing: any) => (
                <TableRow key={listing.id} className="border-border" data-testid={`row-featured-${listing.id}`}>
                  <TableCell className="font-medium">{listing.product?.name}</TableCell>
                  <TableCell className="text-muted-foreground">{listing.vendor?.shopName || '—'}</TableCell>
                  <TableCell>
                    {listing.isLifetime ? (
                      <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30"><Crown className="w-3 h-3 mr-1" />Lifetime</Badge>
                    ) : (
                      <span className="text-sm">{listing.durationDays} day{listing.durationDays !== 1 ? 's' : ''}</span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono">{listing.cost === 0 ? <span className="text-yellow-400">Free</span> : formatPHP(listing.cost)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {listing.isLifetime ? '—' : listing.expiresAt ? new Date(listing.expiresAt).toLocaleDateString() : '—'}
                  </TableCell>
                  <TableCell>
                    {listing.isActive ? (
                      <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {listing.isActive && (
                      <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10" onClick={() => handleRemove(listing.id)} data-testid={`button-remove-featured-${listing.id}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle><Crown className="w-4 h-4 inline mr-2 text-yellow-400" />Grant Lifetime Featured</DialogTitle></DialogHeader>
            <form onSubmit={handleGrant} className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Select Product</label>
                <select required className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)} data-testid="select-featured-product">
                  <option value="">Select a product...</option>
                  {products?.map((p: any) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-muted-foreground">This will mark the product as featured permanently at no cost (admin-only). The product will show in the homepage featured section indefinitely until you remove it.</p>
              <Button type="submit" className="w-full" disabled={grantFeatured.isPending} data-testid="button-confirm-grant-featured">
                <Crown className="w-4 h-4 mr-2" /> Grant Lifetime Featured
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
