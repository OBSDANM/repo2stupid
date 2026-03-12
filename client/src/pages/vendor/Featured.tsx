import { useState } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Star, Crown, Wallet } from "lucide-react";
import { FEATURED_PRICING } from "@shared/schema";

const DURATION_OPTIONS = [
  { days: 1, label: "1 Day" },
  { days: 3, label: "3 Days" },
  { days: 6, label: "6 Days" },
];

export default function VendorFeatured() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: products } = useQuery<any[]>({
    queryKey: ['/api/vendor/products'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/products', { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    }
  });

  const { data: vendorDashboard } = useQuery<any>({
    queryKey: ['/api/vendor/dashboard'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/dashboard', { credentials: 'include' });
      return res.json();
    }
  });

  const [isOpen, setIsOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedDuration, setSelectedDuration] = useState(1);

  const purchaseFeatured = useMutation({
    mutationFn: async (data: { productId: number; durationDays: number }) => {
      const res = await fetch('/api/vendor/featured', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/vendor/products'] });
      qc.invalidateQueries({ queryKey: ['/api/vendor/dashboard'] });
      qc.invalidateQueries({ queryKey: ['/api/featured'] });
      toast({ title: "Product featured successfully!" });
      setIsOpen(false);
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) return;
    try {
      await purchaseFeatured.mutateAsync({ productId: parseInt(selectedProductId), durationDays: selectedDuration });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const cost = (FEATURED_PRICING as any)[selectedDuration] || 0;

  return (
    <VendorLayout>
      <div className="p-8 max-w-4xl mx-auto space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              <Star className="w-7 h-7 text-yellow-400" /> Featured Products
            </h1>
            <p className="text-muted-foreground">Purchase featured slots to showcase your products on the homepage.</p>
          </div>
          <Button onClick={() => setIsOpen(true)} className="rounded-xl" data-testid="button-purchase-featured">
            <Star className="w-4 h-4 mr-2" /> Purchase Slot
          </Button>
        </div>

        {/* Wallet & Pricing info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <Wallet className="w-5 h-5 text-primary" />
              <p className="font-medium">Vendor Wallet</p>
            </div>
            <p className="text-3xl font-display font-bold text-primary">{formatPHP(vendorDashboard?.vendor?.walletBalance || 0)}</p>
            <p className="text-xs text-muted-foreground mt-1">Available for featured purchases</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-5">
            <p className="font-medium mb-3">Pricing</p>
            <div className="space-y-2">
              {DURATION_OPTIONS.map(opt => (
                <div key={opt.days} className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">{opt.label}</span>
                  <span className="font-mono font-bold">{formatPHP((FEATURED_PRICING as any)[opt.days])}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Products with featured status */}
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-4">Your Products</p>
          <div className="space-y-3">
            {products?.map((p: any) => (
              <div key={p.id} className="bg-card border border-border rounded-xl px-5 py-4 flex items-center gap-4" data-testid={`product-featured-row-${p.id}`}>
                <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                  {p.imageUrl ? <img src={p.imageUrl} className="w-full h-full object-cover" /> : <Star className="w-5 h-5 text-muted-foreground" />}
                </div>
                <div className="flex-1">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-sm text-muted-foreground">{formatPHP(p.price)}</p>
                </div>
                {p.isFeatured ? (
                  <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 shrink-0"><Star className="w-3 h-3 mr-1" />Featured</Badge>
                ) : (
                  <Badge variant="secondary" className="shrink-0">Not Featured</Badge>
                )}
              </div>
            ))}
            {(!products || products.length === 0) && (
              <div className="py-12 text-center border border-dashed border-border rounded-2xl">
                <p className="text-muted-foreground">No products yet. Add products first.</p>
              </div>
            )}
          </div>
        </div>

        {/* Purchase Dialog */}
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle><Star className="w-4 h-4 inline mr-2 text-yellow-400" />Purchase Featured Slot</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Select Product</label>
                <select required className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)} data-testid="select-feature-product">
                  <option value="">Choose a product...</option>
                  {products?.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Duration</label>
                <div className="grid grid-cols-3 gap-2">
                  {DURATION_OPTIONS.map(opt => (
                    <div
                      key={opt.days}
                      onClick={() => setSelectedDuration(opt.days)}
                      className={`p-3 rounded-xl border cursor-pointer text-center transition-all ${selectedDuration === opt.days ? 'border-yellow-500/60 bg-yellow-500/5' : 'border-border bg-secondary/30 hover:border-border/80'}`}
                      data-testid={`duration-option-${opt.days}`}
                    >
                      <p className="font-bold text-sm">{opt.label}</p>
                      <p className="text-yellow-400 font-mono text-xs mt-0.5">{formatPHP((FEATURED_PRICING as any)[opt.days])}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-secondary/50 border border-border rounded-xl p-4">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground">Cost</span>
                  <span className="font-bold font-mono">{formatPHP(cost)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Wallet Balance</span>
                  <span className="font-bold font-mono">{formatPHP(vendorDashboard?.vendor?.walletBalance || 0)}</span>
                </div>
                {cost > (vendorDashboard?.vendor?.walletBalance || 0) && (
                  <p className="text-destructive text-xs mt-2">Insufficient wallet balance. Contact admin to top up.</p>
                )}
              </div>
              <p className="text-xs text-muted-foreground">The cost will be deducted from your vendor wallet. Your product will appear in the homepage featured section for the selected duration.</p>
              <Button type="submit" className="w-full bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 hover:bg-yellow-500/30" disabled={purchaseFeatured.isPending || cost > (vendorDashboard?.vendor?.walletBalance || 0)} data-testid="button-confirm-featured">
                <Star className="w-4 h-4 mr-2" />
                {purchaseFeatured.isPending ? "Processing..." : `Feature for ${formatPHP(cost)}`}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </VendorLayout>
  );
}
