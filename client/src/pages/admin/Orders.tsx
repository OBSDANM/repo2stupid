import { useState, useMemo } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAdminOrders, useAdminUpdateOrder } from "@/hooks/use-admin";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPHP } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Search, Eye, XCircle, Package, Truck, CheckCircle2, Clock, Ban,
  MapPin, Hash, User, ShoppingBag, Copy, RefreshCw, Store, Wallet, Crown, CalendarDays
} from "lucide-react";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending:    { label: "Pending",    color: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",  icon: Clock },
  processing: { label: "Processing", color: "bg-blue-500/15 text-blue-400 border-blue-500/30",        icon: RefreshCw },
  shipped:    { label: "Shipped",    color: "bg-purple-500/15 text-purple-400 border-purple-500/30",  icon: Truck },
  delivered:  { label: "Delivered",  color: "bg-green-500/15 text-green-400 border-green-500/30",     icon: CheckCircle2 },
  cancelled:  { label: "Cancelled",  color: "bg-red-500/15 text-red-400 border-red-500/30",           icon: Ban },
};

const ALL_STATUSES = ["all", "pending", "processing", "shipped", "delivered", "cancelled"];

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: "bg-secondary text-muted-foreground border-border", icon: Package };
  const Icon = cfg.icon;
  return (
    <Badge variant="outline" className={`${cfg.color} gap-1 text-xs font-semibold uppercase tracking-wide`}>
      <Icon className="w-3 h-3" />{cfg.label}
    </Badge>
  );
}

function OrderDetailModal({ order, onClose, onStatusChange }: { order: any; onClose: () => void; onStatusChange: (id: number, status: string) => void }) {
  const { toast } = useToast();
  const copyTracking = () => {
    if (order.trackingNumber) {
      navigator.clipboard.writeText(order.trackingNumber);
      toast({ title: "Copied", description: "Tracking number copied to clipboard." });
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-mono">
            <Package className="w-5 h-5 text-primary" />
            Order {order.orderId}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          {/* Buyer Information */}
          <div className="glass-morphism rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Buyer</p>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <div className="font-semibold text-sm leading-none">{order.user?.username}</div>
                  <div className="text-xs text-muted-foreground capitalize mt-0.5">{order.user?.role}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {order.user?.isVip && (
                  <Badge variant="outline" className="bg-yellow-500/15 text-yellow-400 border-yellow-500/30 gap-1 text-xs">
                    <Crown className="w-3 h-3" /> VIP
                  </Badge>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Wallet className="w-3.5 h-3.5 shrink-0" />
                <span>Balance: <span className="text-foreground font-medium">{formatPHP(order.user?.walletBalance ?? 0)}</span></span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                <span>Since {order.user?.createdAt ? new Date(order.user.createdAt).toLocaleDateString() : "—"}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1 border-t border-border">
              <CalendarDays className="w-3.5 h-3.5 shrink-0" />
              <span>Ordered: <span className="text-foreground">{new Date(order.createdAt).toLocaleString()}</span></span>
            </div>
          </div>

          <div className="glass-morphism rounded-xl p-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Items</p>
            {(order.items ?? []).map((item: any) => (
              <div key={item.id} className="flex justify-between items-start text-sm gap-2">
                <div>
                  <span className="text-foreground">{item.quantity}× {item.product?.name ?? "—"}</span>
                  {item.vendor?.shopName && (
                    <div className="flex items-center gap-1 text-xs text-primary/70 mt-0.5">
                      <Store className="w-3 h-3 shrink-0" />
                      {item.vendor.shopName}
                    </div>
                  )}
                </div>
                <span className="text-primary font-semibold shrink-0">{formatPHP(item.priceAtTime * item.quantity)}</span>
              </div>
            ))}
            <div className="border-t border-border pt-2 mt-2 flex justify-between font-bold">
              <span>Total</span>
              <span className="text-primary">{formatPHP(order.totalAmount)}</span>
            </div>
          </div>

          <div className="glass-morphism rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Shipping</p>
            <div className="flex items-start gap-2 text-sm">
              <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <span>{order.shippingAddress || "—"}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Truck className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="capitalize">{order.shippingMethod || "—"}</span>
            </div>
            {order.trackingNumber && (
              <div className="flex items-center gap-2 text-sm">
                <Hash className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="font-mono">{order.trackingNumber}</span>
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={copyTracking}>
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
            )}
          </div>

          <div className="glass-morphism rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Update Status</p>
            <div className="flex items-center gap-3">
              <StatusBadge status={order.status} />
              <Select defaultValue={order.status} onValueChange={(val) => { onStatusChange(order.id, val); onClose(); }}>
                <SelectTrigger className="flex-1 h-8 bg-background border-border text-xs" data-testid="select-order-status-modal">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {Object.entries(STATUS_CONFIG).map(([val, cfg]) => (
                    <SelectItem key={val} value={val}>{cfg.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminOrders() {
  const { data: orders = [], isLoading } = useAdminOrders();
  const updateOrder = useAdminUpdateOrder();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [trackingEdits, setTrackingEdits] = useState<Record<number, string>>({});

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await updateOrder.mutateAsync({ id, status });
      toast({ title: "Status updated", description: `Order marked as ${status}.` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleTrackingUpdate = async (id: number) => {
    const val = trackingEdits[id];
    const original = orders.find((o: any) => o.id === id)?.trackingNumber || "";
    if (val === undefined || val === original) return;
    try {
      await updateOrder.mutateAsync({ id, status: "shipped", trackingNumber: val });
      toast({ title: "Tracking saved", description: "Status set to Shipped." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleCancel = async (id: number) => {
    try {
      await updateOrder.mutateAsync({ id, status: "cancelled" });
      toast({ title: "Order cancelled" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return (orders as any[]).filter((o) => {
      const matchesSearch = !q ||
        o.orderId?.toLowerCase().includes(q) ||
        o.user?.username?.toLowerCase().includes(q) ||
        (o.items ?? []).some((i: any) => i.product?.name?.toLowerCase().includes(q)) ||
        o.trackingNumber?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || o.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: (orders as any[]).length };
    for (const s of ["pending", "processing", "shipped", "delivered", "cancelled"]) {
      c[s] = (orders as any[]).filter((o: any) => o.status === s).length;
    }
    return c;
  }, [orders]);

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold">Orders</h1>
            <p className="text-muted-foreground">Manage customer orders and fulfillment.</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-primary">{(orders as any[]).length}</p>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Orders</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by order ID, customer, product or tracking..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-card border-border"
              data-testid="input-order-search"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_STATUSES.map((s) => {
            const cfg = STATUS_CONFIG[s];
            const active = statusFilter === s;
            return (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                data-testid={`filter-status-${s}`}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wide border transition-all ${
                  active
                    ? s === "all"
                      ? "bg-primary/20 text-primary border-primary/40"
                      : cfg.color
                    : "bg-secondary/40 text-muted-foreground border-border hover:border-primary/30"
                }`}
              >
                {s === "all" ? "All" : cfg.label}
                <span className="ml-1.5 opacity-70">({counts[s] ?? 0})</span>
              </button>
            );
          })}
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead className="w-[180px]">Order / Customer</TableHead>
                <TableHead>Items</TableHead>
                <TableHead className="w-[120px]">Total</TableHead>
                <TableHead className="w-[130px]">Status</TableHead>
                <TableHead className="w-[200px]">Tracking #</TableHead>
                <TableHead className="w-[140px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    Loading orders...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    No orders match your search.
                  </TableCell>
                </TableRow>
              ) : filtered.map((order: any) => (
                <TableRow key={order.id} className="border-border align-middle hover:bg-secondary/20 transition-colors">
                  <TableCell>
                    <div className="font-mono text-xs font-bold text-primary" data-testid={`text-orderid-${order.id}`}>{order.orderId}</div>
                    <div className="flex items-center gap-1 mt-0.5 text-sm text-muted-foreground">
                      <User className="w-3 h-3" />
                      {order.user?.username}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-1">
                      {(order.items ?? []).slice(0, 2).map((i: any) => (
                        <div key={i.id} className="text-xs">
                          <div className="text-muted-foreground flex items-center gap-1">
                            <ShoppingBag className="w-3 h-3 shrink-0" />
                            {i.quantity}× {i.product?.name}
                          </div>
                          {i.vendor?.shopName && (
                            <div className="flex items-center gap-1 text-primary/70 ml-4">
                              <Store className="w-2.5 h-2.5 shrink-0" />
                              {i.vendor.shopName}
                            </div>
                          )}
                        </div>
                      ))}
                      {(order.items ?? []).length > 2 && (
                        <div className="text-xs text-muted-foreground">+{order.items.length - 2} more</div>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <span className="font-bold text-primary">{formatPHP(order.totalAmount)}</span>
                  </TableCell>

                  <TableCell>
                    <Select
                      value={order.status}
                      onValueChange={(val) => handleStatusChange(order.id, val)}
                    >
                      <SelectTrigger className="h-8 bg-background border-border text-xs w-[120px]" data-testid={`select-status-${order.id}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {Object.entries(STATUS_CONFIG).map(([val, cfg]) => (
                          <SelectItem key={val} value={val}>{cfg.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Input
                        placeholder="Add tracking #..."
                        className="bg-background border-border h-8 text-xs w-[145px]"
                        value={trackingEdits[order.id] ?? order.trackingNumber ?? ""}
                        onChange={(e) => setTrackingEdits(prev => ({ ...prev, [order.id]: e.target.value }))}
                        onBlur={() => handleTrackingUpdate(order.id)}
                        data-testid={`input-tracking-${order.id}`}
                      />
                      {(trackingEdits[order.id] ?? order.trackingNumber) && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 shrink-0"
                          onClick={() => {
                            navigator.clipboard.writeText(trackingEdits[order.id] ?? order.trackingNumber ?? "");
                            toast({ title: "Copied" });
                          }}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => setSelectedOrder(order)}
                        title="View details"
                        data-testid={`button-view-${order.id}`}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      {order.status !== "cancelled" && order.status !== "delivered" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-red-400"
                          onClick={() => handleCancel(order.id)}
                          title="Cancel order"
                          data-testid={`button-cancel-${order.id}`}
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {filtered.length > 0 && (
            <div className="px-4 py-3 border-t border-border text-xs text-muted-foreground">
              Showing {filtered.length} of {(orders as any[]).length} orders
            </div>
          )}
        </div>
      </div>

      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={handleStatusChange}
        />
      )}
    </AdminLayout>
  );
}
