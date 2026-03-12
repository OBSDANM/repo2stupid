import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAdminVendors, useAdminCreateVendor, useAdminVendorWallet, useAdminDeactivateVendor, useAdminActivateVendor, useAdminUsers, useAdminDeleteVendor, useAdminDeletedVendors, useAdminRestoreVendor, useAdminSetMaxPrice } from "@/hooks/use-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Store, Plus, Wallet, UserX, Play, Trash2, Link, ShieldCheck, RotateCcw, ChevronDown, ChevronUp } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Link as RouterLink } from "wouter";

export default function AdminVendors() {
  const { data: vendors, isLoading } = useAdminVendors();
  const { data: deletedVendors = [] } = useAdminDeletedVendors();
  const { data: users } = useAdminUsers();
  const createVendor = useAdminCreateVendor();
  const vendorWallet = useAdminVendorWallet();
  const deactivateVendor = useAdminDeactivateVendor();
  const activateVendor = useAdminActivateVendor();
  const deleteVendor = useAdminDeleteVendor();
  const restoreVendor = useAdminRestoreVendor();
  const setMaxPrice = useAdminSetMaxPrice();
  const { toast } = useToast();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [isMaxPriceOpen, setIsMaxPriceOpen] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<any>(null);
  const [walletAmount, setWalletAmount] = useState("");
  const [walletType, setWalletType] = useState<'credit'|'debit'>('credit');
  const [walletDesc, setWalletDesc] = useState("Manual adjustment");
  const [maxPriceInput, setMaxPriceInput] = useState("");
  const [showDeleted, setShowDeleted] = useState(false);

  const [form, setForm] = useState({ userId: "", shopName: "", shopDescription: "", logoUrl: "", isActive: true });

  const nonVendorUsers = users?.filter(u => u.role !== 'vendor' && u.role !== 'admin') || [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createVendor.mutateAsync({
        userId: parseInt(form.userId),
        shopName: form.shopName,
        shopDescription: form.shopDescription || undefined,
        logoUrl: form.logoUrl || undefined,
        isActive: form.isActive
      });
      toast({ title: "Vendor created" });
      setIsCreateOpen(false);
      setForm({ userId: "", shopName: "", shopDescription: "", logoUrl: "", isActive: true });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await vendorWallet.mutateAsync({ id: selectedVendor.id, amount: Math.round(parseFloat(walletAmount) * 100), type: walletType, description: walletDesc });
      toast({ title: "Vendor wallet updated" });
      setIsWalletOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleMaxPriceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const maxProductPrice = Math.round(parseFloat(maxPriceInput) * 100);
      await setMaxPrice.mutateAsync({ vendorId: selectedVendor.id, maxProductPrice });
      toast({ title: "Max price cap updated", description: `${selectedVendor.shopName} can now list products up to ${formatPHP(maxProductPrice)}.` });
      setIsMaxPriceOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleDeactivate = async (vendor: any) => {
    if (!confirm(`Pause vendor "${vendor.shopName}"? Their products will be hidden.`)) return;
    try {
      await deactivateVendor.mutateAsync(vendor.id);
      toast({ title: "Vendor paused" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleActivate = async (vendor: any) => {
    if (!confirm(`Unpause vendor "${vendor.shopName}"? Their account will be restored as a vendor.`)) return;
    try {
      await activateVendor.mutateAsync(vendor.id);
      toast({ title: "Vendor unpaused" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleDelete = async (vendor: any) => {
    if (!confirm(`Move vendor "${vendor.shopName}" to the deleted list? You can restore them later.`)) return;
    try {
      await deleteVendor.mutateAsync(vendor.id);
      toast({ title: "Vendor moved to deleted" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleRestore = async (vendor: any) => {
    if (!confirm(`Restore vendor "${vendor.shopName}"? Their vendor role will be reinstated (products remain hidden until manually re-enabled).`)) return;
    try {
      await restoreVendor.mutateAsync(vendor.id);
      toast({ title: "Vendor restored" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-display font-bold">Vendors</h1>
            <p className="text-muted-foreground">Manage marketplace vendors, balances, and price caps.</p>
          </div>
          <div className="flex items-center gap-3">
            <RouterLink href="/admin/vendor-applications">
              <Button variant="outline" className="rounded-xl">View Applications</Button>
            </RouterLink>
            <Button onClick={() => setIsCreateOpen(true)} className="rounded-xl" data-testid="button-add-vendor">
              <Plus className="w-4 h-4 mr-2" /> Add Vendor
            </Button>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>Shop</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Wallet</TableHead>
                <TableHead>Pending</TableHead>
                <TableHead>Max Cap</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : vendors?.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No vendors yet.</TableCell></TableRow>
              ) : vendors?.map(vendor => (
                <TableRow key={vendor.id} className="border-border" data-testid={`row-vendor-${vendor.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-secondary border border-border flex items-center justify-center overflow-hidden shrink-0">
                        {vendor.logoUrl ? <img src={vendor.logoUrl} className="w-full h-full object-cover" /> : <Store className="w-4 h-4 text-muted-foreground" />}
                      </div>
                      <div>
                        <p className="font-bold">{vendor.shopName}</p>
                        {vendor.shopDescription && <p className="text-xs text-muted-foreground truncate max-w-[180px]">{vendor.shopDescription}</p>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{(vendor as any).user?.username || `User #${vendor.userId}`}</TableCell>
                  <TableCell className="font-mono text-primary font-bold">{formatPHP(vendor.walletBalance)}</TableCell>
                  <TableCell className="font-mono text-yellow-400">{formatPHP((vendor as any).pendingBalance || 0)}</TableCell>
                  <TableCell>
                    {vendor.maxProductPrice ? (
                      <span className="text-sm font-mono font-medium text-foreground">{formatPHP(vendor.maxProductPrice)}</span>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">no cap</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={vendor.isActive ? "default" : "secondary"} className={vendor.isActive ? "bg-green-500/20 text-green-400 border-green-500/30" : ""}>
                      {vendor.isActive ? "Active" : "Paused"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <RouterLink href={`/vendors/${vendor.id}`}>
                        <Button size="sm" variant="ghost" className="rounded-lg" data-testid={`button-view-vendor-${vendor.id}`}>
                          <Link className="w-3.5 h-3.5" />
                        </Button>
                      </RouterLink>
                      <Button size="sm" variant="ghost" className="rounded-lg text-blue-400 hover:bg-blue-500/10" onClick={() => { setSelectedVendor(vendor); setMaxPriceInput(vendor.maxProductPrice ? (vendor.maxProductPrice / 100).toFixed(2) : ""); setIsMaxPriceOpen(true); }} data-testid={`button-set-max-price-${vendor.id}`}>
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" className="rounded-lg" onClick={() => { setSelectedVendor(vendor); setWalletAmount(""); setWalletDesc("Deposit from admin"); setIsWalletOpen(true); }} data-testid={`button-vendor-wallet-${vendor.id}`}>
                        <Wallet className="w-3.5 h-3.5 mr-1.5" /> Wallet
                      </Button>
                      {vendor.isActive ? (
                        <Button size="sm" variant="ghost" className="rounded-lg text-yellow-400 hover:bg-yellow-500/10" onClick={() => handleDeactivate(vendor)} data-testid={`button-deactivate-vendor-${vendor.id}`}>
                          <UserX className="w-3.5 h-3.5 mr-1" /> Pause
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" className="rounded-lg text-green-400 hover:bg-green-500/10" onClick={() => handleActivate(vendor)} data-testid={`button-activate-vendor-${vendor.id}`}>
                          <Play className="w-3.5 h-3.5 mr-1" /> Unpause
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="rounded-lg text-destructive hover:bg-destructive/10" onClick={() => handleDelete(vendor)} data-testid={`button-delete-vendor-${vendor.id}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Recently Deleted Vendors */}
        {(deletedVendors as any[]).length > 0 && (
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <button
              className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-secondary/20 transition-colors"
              onClick={() => setShowDeleted(v => !v)}
            >
              <div className="flex items-center gap-3">
                <Trash2 className="w-4 h-4 text-muted-foreground" />
                <span className="font-semibold text-sm">Recently Deleted</span>
                <Badge variant="secondary" className="text-xs">{(deletedVendors as any[]).length}</Badge>
              </div>
              {showDeleted ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </button>
            {showDeleted && (
              <Table>
                <TableHeader className="bg-secondary/30">
                  <TableRow>
                    <TableHead>Shop</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Wallet</TableHead>
                    <TableHead>Deleted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(deletedVendors as any[]).map(vendor => (
                    <TableRow key={vendor.id} className="border-border opacity-75" data-testid={`row-deleted-vendor-${vendor.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-secondary border border-border flex items-center justify-center overflow-hidden shrink-0">
                            {vendor.logoUrl ? <img src={vendor.logoUrl} className="w-full h-full object-cover" /> : <Store className="w-4 h-4 text-muted-foreground" />}
                          </div>
                          <p className="font-medium line-through text-muted-foreground">{vendor.shopName}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{vendor.user?.username || `User #${vendor.userId}`}</TableCell>
                      <TableCell className="font-mono text-muted-foreground">{formatPHP(vendor.walletBalance)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {vendor.deletedAt ? new Date(vendor.deletedAt).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" className="rounded-lg text-green-400 border-green-500/30 hover:bg-green-500/10" onClick={() => handleRestore(vendor)} data-testid={`button-restore-vendor-${vendor.id}`}>
                          <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Restore
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        )}

        {/* Create Vendor Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Create Vendor</DialogTitle></DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Assign User</label>
                <select required className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.userId} onChange={e => setForm({ ...form, userId: e.target.value })} data-testid="select-vendor-user">
                  <option value="">Select a user</option>
                  {nonVendorUsers.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Shop Name</label>
                <Input required className="bg-background" value={form.shopName} onChange={e => setForm({ ...form, shopName: e.target.value })} data-testid="input-shop-name" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Description</label>
                <Textarea className="bg-background" value={form.shopDescription} onChange={e => setForm({ ...form, shopDescription: e.target.value })} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Logo URL</label>
                <Input className="bg-background" placeholder="https://..." value={form.logoUrl} onChange={e => setForm({ ...form, logoUrl: e.target.value })} />
              </div>
              <Button type="submit" className="w-full" disabled={createVendor.isPending} data-testid="button-create-vendor">Create Vendor</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Vendor Wallet Dialog */}
        <Dialog open={isWalletOpen} onOpenChange={setIsWalletOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Vendor Wallet — {selectedVendor?.shopName}</DialogTitle></DialogHeader>
            {selectedVendor && (
              <form onSubmit={handleWalletSubmit} className="space-y-4 pt-4">
                <div className="bg-secondary/50 p-4 rounded-xl text-center border border-border space-y-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Available Balance</p>
                    <p className="text-2xl font-display font-bold text-primary">{formatPHP(selectedVendor.walletBalance)}</p>
                  </div>
                  {selectedVendor.pendingBalance > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground">Pending Balance</p>
                      <p className="text-sm font-bold text-yellow-400">{formatPHP(selectedVendor.pendingBalance)}</p>
                    </div>
                  )}
                </div>
                <div className="flex gap-2 p-1 bg-background border border-border rounded-xl">
                  <div className={`flex-1 text-center py-2 rounded-lg cursor-pointer font-medium text-sm transition-colors ${walletType === 'credit' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`} onClick={() => setWalletType('credit')}>Add Funds</div>
                  <div className={`flex-1 text-center py-2 rounded-lg cursor-pointer font-medium text-sm transition-colors ${walletType === 'debit' ? 'bg-destructive text-destructive-foreground' : 'text-muted-foreground hover:bg-secondary'}`} onClick={() => setWalletType('debit')}>Deduct</div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Amount (PHP)</label>
                  <Input required type="number" step="0.01" min="0.01" className="bg-background" value={walletAmount} onChange={e => setWalletAmount(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Description</label>
                  <Input required className="bg-background" value={walletDesc} onChange={e => setWalletDesc(e.target.value)} />
                </div>
                <Button type="submit" className="w-full" disabled={vendorWallet.isPending}>Confirm</Button>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* Set Max Price Dialog */}
        <Dialog open={isMaxPriceOpen} onOpenChange={setIsMaxPriceOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-400" />Set Max Price Cap — {selectedVendor?.shopName}
              </DialogTitle>
            </DialogHeader>
            {selectedVendor && (
              <form onSubmit={handleMaxPriceSubmit} className="space-y-4 pt-4">
                <div className="bg-secondary/50 p-4 rounded-xl border border-border text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Current cap</span>
                    <span className="font-semibold">{selectedVendor.maxProductPrice ? formatPHP(selectedVendor.maxProductPrice) : "None"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Vendor wallet</span>
                    <span className="font-semibold text-primary">{formatPHP(selectedVendor.walletBalance)}</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Set the maximum price a vendor can list products for. Set to 0 to remove the cap entirely.
                  Vendors can also increase this themselves by adding to their bond from their wallet.
                </p>
                <div className="space-y-2">
                  <label className="text-sm font-medium">New Max Price (PHP) — 0 = no cap</label>
                  <Input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    className="bg-background"
                    value={maxPriceInput}
                    onChange={e => setMaxPriceInput(e.target.value)}
                    placeholder="e.g. 10000"
                    data-testid="input-max-price"
                  />
                  {maxPriceInput && parseFloat(maxPriceInput) > 0 && (
                    <p className="text-xs text-blue-400">Products can be priced up to {formatPHP(Math.round(parseFloat(maxPriceInput) * 100))}</p>
                  )}
                  {maxPriceInput === "0" && (
                    <p className="text-xs text-muted-foreground">No price cap — vendor can list at any price.</p>
                  )}
                </div>
                <Button type="submit" className="w-full" disabled={setMaxPrice.isPending} data-testid="button-confirm-max-price">
                  {setMaxPrice.isPending ? "Saving..." : "Update Price Cap"}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
