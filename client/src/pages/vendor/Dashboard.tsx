import { useState } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatPHP } from "@/lib/utils";
import { Package, ShoppingCart, DollarSign, Store, Wallet, Clock, TrendingUp, ArrowUpCircle, ShieldCheck, ArrowLeftRight, ArrowDownCircle, User } from "lucide-react";
import { Link as RouterLink } from "wouter";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export default function VendorDashboard() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [isBondOpen, setIsBondOpen] = useState(false);
  const [bondAmount, setBondAmount] = useState("");
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferDirection, setTransferDirection] = useState<'to_vendor' | 'to_user'>('to_vendor');
  const [transferAmount, setTransferAmount] = useState("");

  const { data, isLoading } = useQuery<any>({
    queryKey: ['/api/vendor/dashboard'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/dashboard', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to load vendor dashboard");
      return res.json();
    }
  });

  const increaseBond = useMutation({
    mutationFn: async (amountCents: number) => {
      const res = await fetch('/api/vendor/bond/increase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountCents }),
        credentials: 'include',
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/vendor/dashboard'] });
      toast({ title: "Bond increased!", description: "Your max product price cap has been raised." });
      setIsBondOpen(false);
      setBondAmount("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const transferMutation = useMutation({
    mutationFn: async ({ direction, amount }: { direction: 'to_vendor' | 'to_user'; amount: number }) => {
      const res = await fetch('/api/vendor/wallet/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ direction, amount }),
        credentials: 'include',
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/vendor/dashboard'] });
      qc.invalidateQueries({ queryKey: ['/api/vendor/transactions'] });
      const label = transferDirection === 'to_vendor' ? 'to vendor wallet' : 'to personal wallet';
      toast({ title: "Transfer complete", description: `${formatPHP(Math.round(parseFloat(transferAmount) * 100))} moved ${label}.` });
      setIsTransferOpen(false);
      setTransferAmount("");
    },
    onError: (err: any) => toast({ title: "Transfer failed", description: err.message, variant: "destructive" }),
  });

  const handleBondSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cents = Math.round(parseFloat(bondAmount) * 100);
    if (!cents || cents < 100) {
      toast({ title: "Minimum ₱1.00", variant: "destructive" });
      return;
    }
    increaseBond.mutate(cents);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cents = Math.round(parseFloat(transferAmount) * 100);
    if (!cents || cents < 100) {
      toast({ title: "Minimum ₱1.00", variant: "destructive" });
      return;
    }
    transferMutation.mutate({ direction: transferDirection, amount: cents });
  };

  const vendor = data?.vendor;
  const walletBalance = vendor?.walletBalance ?? 0;
  const pendingBalance = vendor?.pendingBalance ?? 0;
  const totalBalance = walletBalance + pendingBalance;
  const maxPrice = vendor?.maxProductPrice ?? 0;
  const userWalletBalance: number = data?.userWalletBalance ?? 0;

  const transferCents = transferAmount && parseFloat(transferAmount) > 0 ? Math.round(parseFloat(transferAmount) * 100) : 0;
  const fromBalance = transferDirection === 'to_vendor' ? userWalletBalance : walletBalance;
  const toBalance = transferDirection === 'to_vendor' ? walletBalance : userWalletBalance;
  const afterFrom = fromBalance - transferCents;
  const afterTo = toBalance + transferCents;
  const canTransfer = transferCents > 0 && afterFrom >= 0;

  return (
    <VendorLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-display font-bold">Vendor Dashboard</h1>
          {vendor && (
            <div className="flex items-center gap-3 mt-2">
              <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center overflow-hidden">
                {vendor.logoUrl ? <img src={vendor.logoUrl} className="w-full h-full object-cover" alt="shop" /> : <Store className="w-4 h-4 text-muted-foreground" />}
              </div>
              <p className="text-muted-foreground">{vendor.shopName}</p>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${vendor.isActive ? 'bg-green-500/15 text-green-400' : 'bg-destructive/15 text-destructive'}`}>
                {vendor.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          )}
        </div>

        {/* Wallet Balance — primary featured card */}
        <div className="glass-morphism rounded-2xl p-6 border border-primary/20">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Wallet className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Vendor Balance</p>
                <p className="text-xs text-muted-foreground">Your shop earnings</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg text-xs"
                onClick={() => { setTransferDirection('to_vendor'); setTransferAmount(""); setIsTransferOpen(true); }}
                data-testid="button-deposit-vendor"
              >
                <ArrowDownCircle className="w-3.5 h-3.5 mr-1.5 text-green-400" />Deposit
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg text-xs"
                onClick={() => { setTransferDirection('to_user'); setTransferAmount(""); setIsTransferOpen(true); }}
                data-testid="button-transfer-to-personal"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 mr-1.5" />Exchange
              </Button>
              <RouterLink href="/vendor/withdrawals">
                <Button size="sm" variant="outline" className="rounded-lg text-xs">Withdraw</Button>
              </RouterLink>
            </div>
          </div>

          {/* Personal wallet balance row */}
          <div className="flex items-center justify-between px-3 py-2 mb-4 bg-secondary/40 rounded-xl border border-border text-sm">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />Personal wallet balance
            </span>
            <span className="font-semibold font-mono" data-testid="stat-personal-wallet">
              {isLoading ? <span className="inline-block h-4 w-20 bg-secondary rounded animate-pulse" /> : formatPHP(userWalletBalance)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Available balance */}
            <div className="bg-background/50 rounded-xl p-4 border border-border">
              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5">
                <Wallet className="w-3 h-3" />Available
              </p>
              {isLoading ? (
                <div className="h-8 w-28 bg-secondary rounded animate-pulse mt-1" />
              ) : (
                <p className="text-2xl font-display font-bold text-primary" data-testid="stat-wallet-balance">
                  {formatPHP(walletBalance)}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-1">Ready to withdraw</p>
            </div>

            {/* Pending balance */}
            <div className="bg-background/50 rounded-xl p-4 border border-border">
              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5">
                <Clock className="w-3 h-3" />Pending
              </p>
              {isLoading ? (
                <div className="h-8 w-28 bg-secondary rounded animate-pulse mt-1" />
              ) : (
                <p className="text-2xl font-display font-bold text-yellow-400" data-testid="stat-pending-balance">
                  {formatPHP(pendingBalance)}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-1">Awaiting delivery confirm</p>
            </div>

            {/* Total */}
            <div className="bg-background/50 rounded-xl p-4 border border-border">
              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5">
                <TrendingUp className="w-3 h-3" />Total Earnings
              </p>
              {isLoading ? (
                <div className="h-8 w-28 bg-secondary rounded animate-pulse mt-1" />
              ) : (
                <p className="text-2xl font-display font-bold text-foreground" data-testid="stat-total-balance">
                  {formatPHP(totalBalance)}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-1">Available + Pending</p>
            </div>
          </div>

          {pendingBalance > 0 && (
            <p className="text-xs text-yellow-400/80 mt-3 bg-yellow-500/10 rounded-lg px-3 py-2 border border-yellow-500/20">
              You have {formatPHP(pendingBalance)} pending — funds release automatically when buyers confirm delivery or after 2 days.
            </p>
          )}
        </div>

        {/* Bond / Max Price Cap card */}
        <div className="glass-morphism rounded-2xl p-6 border border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-secondary border border-border flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-muted-foreground" />
              </div>
              <div>
                <p className="font-semibold">Listing Bond &amp; Price Cap</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Your products can be priced up to{" "}
                  <span className="text-foreground font-semibold">{maxPrice > 0 ? formatPHP(maxPrice) : "no cap set"}</span>.
                  Increase it by adding to your bond from your wallet.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="rounded-lg shrink-0"
              onClick={() => setIsBondOpen(true)}
              disabled={isLoading}
              data-testid="button-increase-bond"
            >
              <ArrowUpCircle className="w-3.5 h-3.5 mr-1.5" />Increase Bond
            </Button>
          </div>
          {maxPrice > 0 && (
            <div className="mt-4 h-2 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-primary/60 rounded-full" style={{ width: `${Math.min(100, (walletBalance / maxPrice) * 100)}%` }} />
            </div>
          )}
          {maxPrice > 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              Available balance covers {maxPrice > 0 ? Math.min(100, Math.round((walletBalance / maxPrice) * 100)) : 0}% of your cap.
            </p>
          )}
        </div>

        {/* Stats grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1,2,3].map(i => <div key={i} className="h-28 bg-card rounded-xl animate-pulse border border-border" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-card border-border" data-testid="stat-total-revenue">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle>
                <DollarSign className="w-4 h-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-display font-bold">{formatPHP(data?.totalRevenue || 0)}</div>
                <p className="text-xs text-muted-foreground mt-1">Lifetime confirmed orders</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border" data-testid="stat-total-orders">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Orders</CardTitle>
                <ShoppingCart className="w-4 h-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-display font-bold">{data?.totalOrders || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">All time</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border" data-testid="stat-total-products">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Active Products</CardTitle>
                <Package className="w-4 h-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-display font-bold">{data?.totalProducts || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Listed in store</p>
              </CardContent>
            </Card>
          </div>
        )}

        {vendor?.shopDescription && (
          <div className="bg-card border border-border rounded-xl p-5">
            <p className="text-sm text-muted-foreground mb-2">Shop Description</p>
            <p className="text-sm">{vendor.shopDescription}</p>
          </div>
        )}
      </div>

      {/* Increase Bond Dialog */}
      <Dialog open={isBondOpen} onOpenChange={setIsBondOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowUpCircle className="w-5 h-5 text-primary" />Increase Listing Bond
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleBondSubmit} className="space-y-5 pt-2">
            <div className="bg-secondary/50 rounded-xl p-4 space-y-2 border border-border">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Current cap</span>
                <span className="font-semibold">{maxPrice > 0 ? formatPHP(maxPrice) : "None"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Vendor wallet balance</span>
                <span className="font-semibold text-primary">{formatPHP(walletBalance)}</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              The amount you pay is deducted from your vendor wallet and added to your price cap on a 1:1 basis.
            </p>
            <div className="space-y-2">
              <label className="text-sm font-medium">Amount to Add (PHP)</label>
              <Input
                required
                type="number"
                min="1"
                step="0.01"
                className="bg-background"
                placeholder="e.g. 500"
                value={bondAmount}
                onChange={e => setBondAmount(e.target.value)}
                data-testid="input-bond-amount"
              />
              {bondAmount && parseFloat(bondAmount) > 0 && (
                <p className="text-xs text-green-400">
                  New cap: {formatPHP(maxPrice + Math.round(parseFloat(bondAmount) * 100))}
                </p>
              )}
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={increaseBond.isPending || !bondAmount || parseFloat(bondAmount) <= 0}
              data-testid="button-confirm-bond"
            >
              {increaseBond.isPending ? "Processing..." : "Confirm Bond Increase"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Wallet Transfer / Deposit Dialog */}
      <Dialog open={isTransferOpen} onOpenChange={v => { setIsTransferOpen(v); if (!v) setTransferAmount(""); }}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-primary" />
              {transferDirection === 'to_vendor' ? 'Deposit to Vendor Wallet' : 'Transfer to Personal Wallet'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-5 pt-2">
            {/* Direction toggle */}
            <div className="flex gap-1 p-1 bg-secondary rounded-xl">
              <button
                type="button"
                onClick={() => { setTransferDirection('to_vendor'); setTransferAmount(""); }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors ${transferDirection === 'to_vendor' ? 'bg-background shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                data-testid="tab-deposit"
              >
                <ArrowDownCircle className="w-4 h-4 text-green-400" /> Personal → Vendor
              </button>
              <button
                type="button"
                onClick={() => { setTransferDirection('to_user'); setTransferAmount(""); }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors ${transferDirection === 'to_user' ? 'bg-background shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                data-testid="tab-exchange"
              >
                <ArrowUpCircle className="w-4 h-4 text-primary" /> Vendor → Personal
              </button>
            </div>

            {/* Balance overview */}
            <div className="bg-secondary/50 rounded-xl p-4 space-y-2 border border-border text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5"><User className="w-3.5 h-3.5" />Personal wallet</span>
                <span className={`font-semibold font-mono ${transferDirection === 'to_vendor' ? 'text-primary' : ''}`}>{formatPHP(userWalletBalance)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" />Vendor wallet</span>
                <span className={`font-semibold font-mono ${transferDirection === 'to_user' ? 'text-primary' : ''}`}>{formatPHP(walletBalance)}</span>
              </div>
            </div>

            <form onSubmit={handleTransferSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Amount (PHP)</label>
                <Input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  className="bg-background"
                  placeholder="e.g. 100"
                  value={transferAmount}
                  onChange={e => setTransferAmount(e.target.value)}
                  data-testid="input-transfer-amount"
                />
              </div>

              {/* Preview */}
              {transferCents > 0 && (
                <div className="bg-secondary/30 rounded-xl p-3 border border-border space-y-1.5 text-xs">
                  <p className="text-muted-foreground font-medium uppercase tracking-wide text-[10px] mb-2">After Transfer</p>
                  {transferDirection === 'to_vendor' ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground flex items-center gap-1"><User className="w-3 h-3" />Personal wallet</span>
                        <span className={`font-mono font-semibold ${userWalletBalance - transferCents < 0 ? 'text-destructive' : 'text-foreground'}`}>
                          {formatPHP(userWalletBalance - transferCents)} <span className="text-muted-foreground text-[10px]">was {formatPHP(userWalletBalance)}</span>
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground flex items-center gap-1"><Wallet className="w-3 h-3" />Vendor wallet</span>
                        <span className="font-mono font-semibold text-green-400">
                          {formatPHP(walletBalance + transferCents)} <span className="text-muted-foreground text-[10px]">was {formatPHP(walletBalance)}</span>
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground flex items-center gap-1"><Wallet className="w-3 h-3" />Vendor wallet</span>
                        <span className={`font-mono font-semibold ${walletBalance - transferCents < 0 ? 'text-destructive' : 'text-foreground'}`}>
                          {formatPHP(walletBalance - transferCents)} <span className="text-muted-foreground text-[10px]">was {formatPHP(walletBalance)}</span>
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground flex items-center gap-1"><User className="w-3 h-3" />Personal wallet</span>
                        <span className="font-mono font-semibold text-green-400">
                          {formatPHP(userWalletBalance + transferCents)} <span className="text-muted-foreground text-[10px]">was {formatPHP(userWalletBalance)}</span>
                        </span>
                      </div>
                    </>
                  )}
                  {!canTransfer && (
                    <p className="text-destructive pt-1">Insufficient balance in the source wallet.</p>
                  )}
                </div>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={transferMutation.isPending || !canTransfer}
                data-testid="button-confirm-transfer"
              >
                {transferMutation.isPending ? "Processing..." : `Transfer ${transferCents > 0 ? formatPHP(transferCents) : ''}`}
              </Button>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </VendorLayout>
  );
}
