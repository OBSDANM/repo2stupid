import { useState, useRef, useEffect } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Package, Truck, MessageSquare, Send, Copy, Check, Search, X, ChevronDown, ChevronUp, Clock, Filter } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const STATUS_COLORS: Record<string, string> = {
  pending:    "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  processing: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  shipped:    "bg-purple-500/20 text-purple-400 border-purple-500/30",
  delivered:  "bg-green-500/20 text-green-400 border-green-500/30",
  cancelled:  "bg-destructive/20 text-destructive border-destructive/30",
};

const STATUS_TABS = ["all", "pending", "processing", "shipped", "delivered", "cancelled"] as const;
type StatusTab = typeof STATUS_TABS[number];

const ROLE_COLORS: Record<string, string> = {
  buyer:  "bg-primary/10 text-primary",
  admin:  "bg-purple-500/10 text-purple-400",
  vendor: "bg-blue-500/10 text-blue-400",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  return (
    <button
      onClick={async e => {
        e.stopPropagation();
        try { await navigator.clipboard.writeText(text); setCopied(true); toast({ title: "Copied!" }); setTimeout(() => setCopied(false), 2000); }
        catch { toast({ title: "Copy failed", variant: "destructive" }); }
      }}
      className="absolute top-2 right-2 p-1.5 rounded-md bg-secondary/80 hover:bg-secondary border border-border transition-colors"
      title="Copy address" data-testid="button-copy-address"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
    </button>
  );
}

function OrderChat({ orderId }: { orderId: number }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [msg, setMsg] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: messages } = useQuery<any[]>({
    queryKey: ['/api/orders', orderId, 'messages'],
    queryFn: async () => {
      const res = await fetch(`/api/orders/${orderId}/messages`, { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 5000,
  });

  const sendMsg = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch(`/api/orders/${orderId}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }), credentials: 'include' });
      if (!res.ok) throw new Error("Failed to send");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/api/orders', orderId, 'messages'] })
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <div className="border border-border rounded-xl overflow-hidden mt-3">
      <div className="bg-secondary/50 px-4 py-2.5 border-b border-border flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-primary" />
        <p className="text-sm font-medium">Order Chat</p>
        <span className="ml-auto text-xs text-muted-foreground">{messages?.length ?? 0} messages</span>
      </div>
      <div ref={scrollRef} className="h-44 overflow-y-auto p-3 space-y-2.5 bg-background/30">
        {messages?.length === 0 && <p className="text-center text-xs text-muted-foreground py-4">No messages. Start the conversation.</p>}
        {messages?.map((m: any) => (
          <div key={m.id} className={`flex gap-2 ${m.userId === user?.id ? 'flex-row-reverse' : ''}`}>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${ROLE_COLORS[m.senderRole] || 'bg-secondary'}`}>
              {m.senderRole[0].toUpperCase()}
            </div>
            <div className={`max-w-[75%] px-2.5 py-1.5 rounded-xl text-sm ${m.userId === user?.id ? 'bg-primary/20 rounded-tr-none' : 'bg-secondary/70 rounded-tl-none'}`}>
              <p className="text-[9px] text-muted-foreground mb-0.5">{m.user?.username} · {m.senderRole}</p>
              <p>{m.message}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="p-2.5 border-t border-border flex gap-2 bg-background/20">
        <Input className="bg-background flex-1 h-8 text-sm" placeholder="Message buyer..." value={msg}
          onChange={e => setMsg(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} />
        <Button size="sm" className="h-8 px-2.5" onClick={() => { if (msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} disabled={sendMsg.isPending}>
          <Send className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

function formatDate(dateStr: string) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function VendorOrders() {
  const qc = useQueryClient();
  const { data: orders, isLoading } = useQuery<any[]>({
    queryKey: ['/api/vendor/orders'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/orders', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to fetch orders");
      return res.json();
    }
  });
  const { toast } = useToast();

  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [tracking, setTracking] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [chatOrderId, setChatOrderId] = useState<number | null>(null);
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<StatusTab>("all");

  const updateMutation = useMutation({
    mutationFn: async ({ id, status, trackingNumber }: any) => {
      const res = await fetch(`/api/vendor/orders/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, trackingNumber }), credentials: 'include' });
      if (!res.ok) throw new Error("Failed to update order");
      return res.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['/api/vendor/orders'] }); }
  });

  const openUpdate = (order: any) => {
    setSelectedOrder(order);
    setStatus(order.status);
    setTracking(order.trackingNumber || "");
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateMutation.mutateAsync({ id: selectedOrder.id, status, trackingNumber: tracking });
      toast({ title: "Order updated successfully" });
      setIsOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const allOrders = orders || [];
  const filtered = allOrders.filter(o => {
    const matchStatus = activeTab === "all" || o.status === activeTab;
    const q = search.toLowerCase().trim();
    const matchSearch = !q || o.orderId?.toLowerCase().includes(q) || o.user?.username?.toLowerCase().includes(q) || o.trackingNumber?.toLowerCase().includes(q) || o.items?.some((i: any) => i.product?.name?.toLowerCase().includes(q));
    return matchStatus && matchSearch;
  });

  const counts: Record<string, number> = { all: allOrders.length };
  STATUS_TABS.slice(1).forEach(s => { counts[s] = allOrders.filter(o => o.status === s).length; });

  const totalRevenue = allOrders.filter(o => o.status === 'delivered').reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <VendorLayout>
      <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold">My Orders</h1>
            <p className="text-muted-foreground text-sm mt-0.5">Manage orders, update shipping status, and chat with buyers.</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs text-muted-foreground">Total Delivered Revenue</p>
            <p className="text-2xl font-display font-bold text-green-400">{formatPHP(totalRevenue)}</p>
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { label: "Total",      value: allOrders.length,                                    color: "text-foreground" },
            { label: "Pending",    value: counts.pending ?? 0,                                 color: "text-yellow-400" },
            { label: "Processing", value: counts.processing ?? 0,                              color: "text-blue-400" },
            { label: "Shipped",    value: counts.shipped ?? 0,                                 color: "text-purple-400" },
            { label: "Delivered",  value: counts.delivered ?? 0,                               color: "text-green-400" },
          ].map(s => (
            <div key={s.label} className="bg-card border border-border rounded-xl p-3 text-center">
              <p className={`text-xl font-display font-bold ${s.color}`}>{s.value}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Search + Filter bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              className="pl-9 bg-card border-border"
              placeholder="Search by order ID, customer, product, or tracking..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              data-testid="input-search-orders"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Status tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {STATUS_TABS.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border whitespace-nowrap transition-colors ${activeTab === tab ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground hover:border-foreground/20'}`}
              data-testid={`tab-status-${tab}`}
            >
              {tab === 'all' ? 'All Orders' : tab.charAt(0).toUpperCase() + tab.slice(1)}
              {counts[tab] > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${activeTab === tab ? 'bg-white/20' : 'bg-secondary'}`}>{counts[tab]}</span>
              )}
            </button>
          ))}
        </div>

        {/* Order list */}
        {isLoading ? (
          <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-24 bg-card rounded-xl animate-pulse border border-border" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center border border-dashed border-border rounded-2xl">
            <Package className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="font-medium">{search || activeTab !== 'all' ? "No matching orders" : "No orders yet"}</p>
            <p className="text-sm text-muted-foreground mt-1">{search ? "Try a different search term." : activeTab !== 'all' ? "No orders with this status." : "Orders will appear here once customers purchase your products."}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence initial={false}>
            {filtered.map((order, idx) => {
              const isDelivered = order.status === 'delivered';
              const isExpanded = expandedOrder === order.id;
              const itemCount = order.items?.length ?? 0;

              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10, scale: 0.98 }}
                  transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94], delay: idx * 0.04 }}
                  layout
                  className="bg-card border border-border rounded-xl overflow-hidden"
                  data-testid={`row-order-${order.id}`}
                >
                  {/* Order header — always visible */}
                  <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-4 flex-wrap">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Order ID</p>
                        <p className="font-mono font-semibold text-sm">{order.orderId}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Customer</p>
                        <p className="font-medium text-sm">{order.user?.username ?? '—'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Amount</p>
                        <p className="font-bold text-primary">{formatPHP(order.totalAmount)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Date</p>
                        <p className="text-sm flex items-center gap-1"><Clock className="w-3 h-3 text-muted-foreground" />{formatDate(order.createdAt)}</p>
                      </div>
                      {order.trackingNumber && (
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Tracking</p>
                          <p className="font-mono text-sm text-purple-400">{order.trackingNumber}</p>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      <Badge variant="outline" className={`${STATUS_COLORS[order.status] ?? ""} capitalize`}>{order.status}</Badge>
                      <Button size="sm" variant="outline" className="rounded-lg h-8" onClick={() => openUpdate(order)} data-testid={`button-update-order-${order.id}`}>
                        <Truck className="w-3.5 h-3.5 mr-1.5" /> Update
                      </Button>
                      {!isDelivered && (
                        <Button size="sm" variant="ghost" className="rounded-lg h-8" onClick={() => setChatOrderId(chatOrderId === order.id ? null : order.id)} data-testid={`button-chat-order-${order.id}`}>
                          <MessageSquare className="w-3.5 h-3.5 mr-1.5" /> Chat
                        </Button>
                      )}
                      <button
                        onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                        className="p-1.5 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                        data-testid={`button-expand-order-${order.id}`}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Items preview (always visible, collapsed) */}
                  {!isExpanded && (
                    <div className="px-5 pb-3 border-t border-border/50">
                      <div className="flex items-center gap-2 mt-2.5">
                        <div className="flex -space-x-2">
                          {order.items?.slice(0, 4).map((item: any) => (
                            <div key={item.id} className="w-7 h-7 rounded-full bg-secondary border-2 border-card overflow-hidden">
                              {item.product?.imageUrl ? <img src={item.product.imageUrl} className="w-full h-full object-cover" alt="" /> : <Package className="w-3 h-3 text-muted-foreground m-auto" />}
                            </div>
                          ))}
                          {itemCount > 4 && <div className="w-7 h-7 rounded-full bg-secondary border-2 border-card flex items-center justify-center text-[9px] font-bold">+{itemCount - 4}</div>}
                        </div>
                        <p className="text-xs text-muted-foreground">{itemCount} item{itemCount !== 1 ? 's' : ''}</p>
                        <button onClick={() => setExpandedOrder(order.id)} className="text-xs text-primary hover:underline ml-auto">View details</button>
                      </div>
                    </div>
                  )}

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="px-5 pb-5 border-t border-border/50 space-y-4 pt-4">
                      {/* Items table */}
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Items</p>
                        <div className="space-y-2">
                          {order.items?.map((item: any) => (
                            <div key={item.id} className="flex items-center gap-3 p-2.5 bg-secondary/30 rounded-xl">
                              <div className="w-10 h-10 rounded-lg bg-secondary overflow-hidden shrink-0">
                                {item.product?.imageUrl ? <img src={item.product.imageUrl} className="w-full h-full object-cover" alt="" /> : <Package className="w-4 h-4 text-muted-foreground m-auto mt-3" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{item.product?.name ?? 'Product'}</p>
                                <p className="text-xs text-muted-foreground">Qty: {item.quantity} · {formatPHP(item.priceAtTime)} each</p>
                              </div>
                              <p className="text-sm font-semibold shrink-0">{formatPHP(item.priceAtTime * item.quantity)}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Shipping address */}
                      {order.shippingAddress && (
                        <div>
                          <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Shipping Address</p>
                          <div className="relative bg-secondary/40 border border-border rounded-xl p-4 pr-10 cursor-pointer hover:bg-secondary/60 transition-colors"
                            onClick={() => navigator.clipboard.writeText(order.shippingAddress).catch(() => {})}
                            title="Click to copy" data-testid={`shipping-address-${order.id}`}>
                            <p className="text-sm font-mono break-all leading-relaxed">{order.shippingAddress}</p>
                            <CopyButton text={order.shippingAddress} />
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-1 ml-1">Click to copy address</p>
                        </div>
                      )}

                      {/* Chat */}
                      {!isDelivered && chatOrderId === order.id && <OrderChat orderId={order.id} />}
                      {isDelivered && chatOrderId === order.id && (
                        <div className="border border-green-500/20 rounded-xl p-4 text-center text-sm text-muted-foreground bg-green-500/5">
                          Chat is closed — this order has been delivered.
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })}
            </AnimatePresence>
          </div>
        )}

        {/* Results count */}
        {!isLoading && allOrders.length > 0 && (
          <p className="text-xs text-muted-foreground text-center">
            Showing {filtered.length} of {allOrders.length} orders
            {search && ` matching "${search}"`}
            {activeTab !== 'all' && ` · ${activeTab}`}
          </p>
        )}

        {/* Update dialog */}
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader>
              <DialogTitle>Update Order</DialogTitle>
              <p className="text-sm text-muted-foreground font-mono">{selectedOrder?.orderId}</p>
            </DialogHeader>
            {selectedOrder && (
              <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                {/* Current status indicator */}
                <div className="flex items-center gap-2 p-3 bg-secondary/40 rounded-xl">
                  <span className="text-xs text-muted-foreground">Current status:</span>
                  <Badge variant="outline" className={`${STATUS_COLORS[selectedOrder.status] ?? ""} capitalize`}>{selectedOrder.status}</Badge>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">New Status</label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={status} onChange={e => setStatus(e.target.value)}>
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="shipped">Shipped</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <p className="text-xs text-muted-foreground">Note: Only buyers can confirm delivery.</p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Tracking Number</label>
                  <Input className="bg-background font-mono" placeholder="e.g. PH123456789" value={tracking} onChange={e => setTracking(e.target.value)} data-testid="input-tracking" />
                  {status === 'shipped' && !tracking && (
                    <p className="text-xs text-yellow-400">Tip: Add a tracking number when marking as shipped.</p>
                  )}
                </div>
                <Button type="submit" className="w-full" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Updating..." : "Save Changes"}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </VendorLayout>
  );
}
