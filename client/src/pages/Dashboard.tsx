import { useState, useRef, useEffect } from "react";
import { Layout } from "@/components/Layout";
import { FadeIn, FadeInStagger, FadeInItem } from "@/components/FadeIn";
import { useAuth } from "@/hooks/use-auth";
import { useMyOrders } from "@/hooks/use-orders";
import { useWalletHistory } from "@/hooks/use-wallet";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatPHP } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Wallet, Package, Clock, ArrowDownLeft, ArrowUpRight, Truck, AlertTriangle, Crown, Plus, MessageSquare, Send, CalendarClock, CheckCircle2, Star, Upload, Info, QrCode, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, formatDistanceToNow } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  processing: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  shipped: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  delivered: "bg-green-500/20 text-green-400 border-green-500/30",
  cancelled: "bg-destructive/20 text-destructive border-destructive/30",
};

const DISPUTE_STATUS_COLORS: Record<string, string> = {
  open: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  in_review: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  resolved: "bg-green-500/20 text-green-400 border-green-500/30",
  closed: "bg-secondary text-muted-foreground border-border",
};

const ROLE_COLORS: Record<string, string> = {
  buyer: "bg-primary/10 text-primary",
  admin: "bg-purple-500/10 text-purple-400",
  vendor: "bg-blue-500/10 text-blue-400",
};

const VIP_PLANS = [
  { id: 'monthly', label: 'Monthly', price: 29900, duration: '30 days', perks: ['5% discount on orders', 'Priority support', 'Exclusive deals'] },
  { id: 'quarterly', label: 'Quarterly', price: 79900, duration: '90 days', perks: ['5% discount on orders', 'Priority support', 'Exclusive deals', 'Quarterly badge'] },
  { id: 'annual', label: 'Annual', price: 299900, duration: '365 days', perks: ['5% discount on orders', 'Priority support', 'Exclusive deals', 'Annual badge', 'Same-day perks'] },
];

function OrderChat({ orderId }: { orderId: number }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [msg, setMsg] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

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
      const res = await fetch(`/api/orders/${orderId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        credentials: 'include'
      });
      if (!res.ok) throw new Error("Failed to send");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/api/orders', orderId, 'messages'] })
  });

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <div className="bg-secondary/50 px-4 py-2.5 border-b border-border flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-muted-foreground" />
        <p className="text-sm font-medium">Chat with Vendor</p>
      </div>
      <div className="h-44 overflow-y-auto p-3 space-y-2.5">
        {messages?.length === 0 && <p className="text-center text-xs text-muted-foreground py-4">No messages yet. Ask the vendor about your order!</p>}
        {messages?.map((m: any) => (
          <div key={m.id} className={`flex gap-2.5 ${m.userId === user?.id ? 'flex-row-reverse' : ''}`}>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${ROLE_COLORS[m.senderRole] || 'bg-secondary'}`}>
              {m.senderRole[0].toUpperCase()}
            </div>
            <div className={`max-w-[80%] px-2.5 py-1.5 rounded-lg text-sm ${m.userId === user?.id ? 'bg-primary/20' : 'bg-secondary/70'}`}>
              <p className="text-[9px] text-muted-foreground mb-0.5">{m.user?.username} · {m.senderRole}</p>
              <p>{m.message}</p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="p-2.5 border-t border-border flex gap-2">
        <Input className="bg-background flex-1 h-8 text-sm" placeholder="Ask about your order..." value={msg} onChange={e => setMsg(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} />
        <Button size="sm" className="h-8 px-2.5" onClick={() => { if (msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} disabled={sendMsg.isPending}>
          <Send className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

function DisputeThread({ dispute }: { dispute: any }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [msg, setMsg] = useState("");
  const [expanded, setExpanded] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const canSend = dispute.status === 'open' || dispute.status === 'in_review';

  const { data: messages } = useQuery<any[]>({
    queryKey: ['/api/disputes', dispute.id, 'messages'],
    enabled: expanded,
    queryFn: async () => {
      const res = await fetch(`/api/disputes/${dispute.id}/messages`, { credentials: 'include' });
      return res.json();
    },
    refetchInterval: expanded ? 5000 : false,
  });

  const sendMsg = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch(`/api/disputes/${dispute.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        credentials: 'include'
      });
      if (!res.ok) throw new Error("Failed to send");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/api/disputes', dispute.id, 'messages'] })
  });

  useEffect(() => { if (expanded) bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, expanded]);

  return (
    <Card className="bg-card border-border" data-testid={`card-dispute-${dispute.id}`}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <p className="font-bold mb-1">{dispute.title}</p>
            <p className="text-sm text-muted-foreground">{dispute.description}</p>
            {dispute.adminNote && (
              <div className="mt-3 bg-secondary/50 border border-border rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Admin Note:</p>
                <p className="text-sm">{dispute.adminNote}</p>
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2">{new Date(dispute.createdAt!).toLocaleDateString()}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge variant="outline" className={DISPUTE_STATUS_COLORS[dispute.status] || ""}>{dispute.status.replace('_', ' ')}</Badge>
            <Button size="sm" variant="ghost" className="text-xs" onClick={() => setExpanded(!expanded)}>
              <MessageSquare className="w-3.5 h-3.5 mr-1.5" />{expanded ? 'Hide' : 'Chat'}
            </Button>
          </div>
        </div>

        {expanded && (
          <div className="mt-4 border border-border rounded-xl overflow-hidden">
            <div className="h-44 overflow-y-auto p-3 space-y-2.5">
              {messages?.length === 0 && <p className="text-center text-xs text-muted-foreground py-4">No messages yet.</p>}
              {messages?.map((m: any) => (
                <div key={m.id} className={`flex gap-2.5 ${m.userId === user?.id ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${ROLE_COLORS[m.senderRole] || 'bg-secondary'}`}>
                    {m.senderRole[0].toUpperCase()}
                  </div>
                  <div className={`max-w-[80%] px-2.5 py-1.5 rounded-lg text-sm ${m.userId === user?.id ? 'bg-primary/20' : 'bg-secondary/70'}`}>
                    <p className="text-[9px] text-muted-foreground mb-0.5">{m.user?.username} · {m.senderRole}</p>
                    <p>{m.message}</p>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
            {canSend ? (
              <div className="p-2.5 border-t border-border flex gap-2">
                <Input className="bg-background flex-1 h-8 text-sm" placeholder="Add a message..." value={msg} onChange={e => setMsg(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} />
                <Button size="sm" className="h-8 px-2.5" onClick={() => { if (msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} disabled={sendMsg.isPending}>
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </div>
            ) : (
              <p className="text-center text-xs text-muted-foreground p-2.5 border-t border-border">Dispute {dispute.status}. Chat closed.</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: orders, isLoading: ordersLoading } = useMyOrders();
  const { data: history, isLoading: historyLoading } = useWalletHistory();
  const { data: disputes, isLoading: disputesLoading } = useQuery<any[]>({
    queryKey: ['/api/disputes/me'],
    queryFn: async () => {
      const res = await fetch('/api/disputes/me', { credentials: 'include' });
      return res.json();
    }
  });
  const { data: siteConfig } = useQuery<any>({
    queryKey: ['/api/site-config'],
    queryFn: async () => {
      const res = await fetch('/api/site-config');
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 60_000,
  });
  const { toast } = useToast();
  const qc = useQueryClient();

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [vipOpen, setVipOpen] = useState(false);
  const [disputeForm, setDisputeForm] = useState({ orderId: "", title: "", description: "" });
  const [selectedVipPlan, setSelectedVipPlan] = useState('monthly');
  const [chatOrderId, setChatOrderId] = useState<number | null>(null);
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositMethod, setDepositMethod] = useState<'gcash' | 'maya'>('gcash');
  const [depositAmount, setDepositAmount] = useState('');
  const [depositRef, setDepositRef] = useState('');
  const [depositScreenshot, setDepositScreenshot] = useState<{ data: string; mime: string } | null>(null);

  const createDispute = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/disputes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), credentials: 'include' });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['/api/disputes/me'] }); }
  });

  const subscribeVip = useMutation({
    mutationFn: async (plan: string) => {
      const res = await fetch('/api/vip/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan }), credentials: 'include' });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['/api/auth/me'] }); toast({ title: "VIP activated! Enjoy your perks." }); setVipOpen(false); }
  });

  const confirmDelivery = useMutation({
    mutationFn: async (orderId: number) => {
      const res = await fetch(`/api/orders/${orderId}/confirm-delivery`, { method: 'POST', credentials: 'include' });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/orders/me'] });
      toast({ title: "Delivery confirmed!", description: "Vendor has been paid for this order." });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
  });

  

  const submitDeposit = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/deposits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/wallet/history'] });
      toast({ title: 'Deposit submitted!', description: 'Your deposit request is pending review.' });
      setDepositOpen(false);
      setDepositAmount(''); setDepositRef(''); setDepositScreenshot(null);
    },
    onError: (err: any) => toast({ title: 'Error', description: err.message, variant: 'destructive' })
  });

  // Dispute eligibility: must have a shipped order that has been shipped 7+ days and not yet delivered
  const canOpenDispute = orders?.some((o: any) => {
    if (o.status === 'delivered' || o.status === 'cancelled') return false;
    if (o.status !== 'shipped') return false;
    if (!o.shippedAt) return false;
    const daysSinceShipped = (Date.now() - new Date(o.shippedAt).getTime()) / (1000 * 60 * 60 * 24);
    return daysSinceShipped >= 7;
  }) || false;const handleDisputeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createDispute.mutateAsync({ orderId: disputeForm.orderId ? parseInt(disputeForm.orderId) : undefined, title: disputeForm.title, description: disputeForm.description });
      toast({ title: "Dispute submitted" });
      setDisputeOpen(false);
      setDisputeForm({ orderId: "", title: "", description: "" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  if (!user) return null;

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20">
        <FadeIn className="flex flex-col md:flex-row items-start justify-between gap-6 mb-12">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="font-display text-4xl font-bold tracking-tight">Welcome back, {user.username}</h1>
              {user.isVip && <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30"><Crown className="w-3 h-3 mr-1" />VIP</Badge>}
            </div>
            <p className="text-muted-foreground">Manage your orders, wallet, and disputes.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center w-full md:w-auto">
            <Card className="w-full sm:w-auto bg-gradient-to-br from-card to-secondary border-border shadow-xl">
              <CardContent className="p-5 flex items-center gap-5">
                <div className="w-12 h-12 rounded-2xl bg-background flex items-center justify-center shrink-0 border border-border">
                  <Wallet className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground font-medium mb-0.5">Wallet Balance</p>
                  <h2 className="text-2xl font-display font-bold text-primary" data-testid="text-wallet-balance">{formatPHP(user.walletBalance)}</h2>
                </div>
                <div className="w-px h-10 bg-border shrink-0" />
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    className="rounded-xl px-4 h-9 font-semibold"
                    onClick={() => setDepositOpen(true)}
                    data-testid="button-top-up-overview"
                  >
                    <QrCode className="w-3.5 h-3.5 mr-1.5" /> Top Up
                  </Button>
                  {!user.isVip && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl px-4 h-9 font-semibold border-yellow-500/50 text-yellow-400 hover:bg-yellow-500/10"
                      onClick={() => setVipOpen(true)}
                      data-testid="button-get-vip"
                    >
                      <Crown className="w-3.5 h-3.5 mr-1.5" /> Get VIP
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </FadeIn>

        <FadeIn delay={0.15}>
        <Tabs defaultValue="orders" className="w-full">
          <TabsList className="mb-8 bg-card border border-border w-full justify-start p-1 h-auto rounded-xl flex-wrap gap-1">
            <TabsTrigger value="orders" className="rounded-lg py-2.5 px-5 text-sm data-[state=active]:bg-secondary data-[state=active]:text-foreground">
              <Package className="w-4 h-4 mr-2" /> Orders
            </TabsTrigger>
            <TabsTrigger value="wallet" className="rounded-lg py-2.5 px-5 text-sm data-[state=active]:bg-secondary data-[state=active]:text-foreground">
              <Clock className="w-4 h-4 mr-2" /> Wallet
            </TabsTrigger>
            <TabsTrigger value="disputes" className="rounded-lg py-2.5 px-5 text-sm data-[state=active]:bg-secondary data-[state=active]:text-foreground">
              <AlertTriangle className="w-4 h-4 mr-2" /> Disputes
            </TabsTrigger>
          </TabsList>

          {/* Orders Tab */}
          <TabsContent value="orders" className="space-y-6">
            {ordersLoading ? (
              <div className="space-y-4">{[1,2,3].map(i => <div key={i} className="h-24 bg-card rounded-xl animate-pulse" />)}</div>
            ) : orders?.length === 0 ? (
              <div className="py-20 text-center border border-dashed border-border rounded-2xl">
                <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-display font-semibold mb-2">No orders yet</h3>
                <p className="text-muted-foreground">Your orders will appear here.</p>
              </div>
            ) : (
              orders?.map((order: any) => {
                const isDelivered = order.status === 'delivered';
                const eta = order.estimatedDelivery ? new Date(order.estimatedDelivery) : null;
                const etaPast = eta && eta < new Date();

                return (
                  <Card key={order.id} className="bg-card border-border overflow-hidden" data-testid={`card-order-${order.id}`}>
                    <div className="bg-secondary/50 px-6 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex flex-wrap gap-6">
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Order ID</p>
                          <p className="font-mono font-medium text-sm">{order.orderId}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Date</p>
                          <p className="font-medium text-sm">{new Date(order.createdAt!).toLocaleDateString()}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-0.5">Total</p>
                          <p className="font-bold text-primary text-sm">{formatPHP(order.totalAmount)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        <Badge variant="outline" className={STATUS_COLORS[order.status] || "uppercase text-xs"} data-testid={`status-order-${order.id}`}>
                          {order.status}
                        </Badge>
                        {!isDelivered && (
                          <Button size="sm" variant="ghost" className="rounded-lg text-xs" onClick={() => setChatOrderId(chatOrderId === order.id ? null : order.id)} data-testid={`button-order-chat-${order.id}`}>
                            <MessageSquare className="w-3.5 h-3.5 mr-1.5" />{chatOrderId === order.id ? 'Hide' : 'Chat'}
                          </Button>
                        )}
                      </div>
                    </div>
                    <CardContent className="p-6 space-y-4">
                      <div className="space-y-2">
                        {order.items.map((item: any) => (
                          <div key={item.id} className="flex justify-between items-center text-sm">
                            <span className="flex gap-3"><span className="text-muted-foreground">{item.quantity}×</span><span>{item.product?.name}</span></span>
                            <span>{formatPHP(item.priceAtTime * item.quantity)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Shipping Method */}
                        <div className="flex items-center gap-3 bg-secondary/50 border border-border rounded-xl p-3.5">
                          <Truck className="w-4 h-4 text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-xs text-muted-foreground">Shipping</p>
                            <p className="text-sm font-medium capitalize">{order.shippingMethod}</p>
                          </div>
                        </div>

                        {/* ETA */}
                        {eta && (
                          <div className={`flex items-center gap-3 border rounded-xl p-3.5 ${isDelivered ? 'bg-green-500/10 border-green-500/30' : etaPast ? 'bg-orange-500/10 border-orange-500/30' : 'bg-secondary/50 border-border'}`} data-testid={`eta-order-${order.id}`}>
                            <CalendarClock className={`w-4 h-4 shrink-0 ${isDelivered ? 'text-green-400' : etaPast ? 'text-orange-400' : 'text-muted-foreground'}`} />
                            <div>
                              <p className="text-xs text-muted-foreground">
                                {isDelivered ? 'Delivered' : 'Estimated Delivery'}
                              </p>
                              <p className={`text-sm font-medium ${isDelivered ? 'text-green-400' : etaPast ? 'text-orange-400' : ''}`}>
                                {format(eta, 'MMM d, yyyy')}
                              </p>
                              {!isDelivered && (
                                <p className="text-[10px] text-muted-foreground">{etaPast ? 'overdue' : `in ${formatDistanceToNow(eta)}`}</p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Tracking */}
                      {order.trackingNumber && (
                        <div className="flex items-center gap-3 bg-secondary/50 border border-border rounded-xl p-4" data-testid={`tracking-${order.id}`}>
                          <Truck className="w-4 h-4 text-primary shrink-0" />
                          <div>
                            <p className="text-xs text-muted-foreground mb-0.5">Tracking Number</p>
                            <p className="font-mono font-bold text-sm">{order.trackingNumber}</p>
                          </div>
                        </div>
                      )}

                      {/* Confirm Delivery Button (shipped orders only) */}
                      {order.status === 'shipped' && (
                        <div className="flex items-center justify-between bg-green-500/10 border border-green-500/30 rounded-xl p-4 gap-4">
                          <div>
                            <p className="text-sm font-semibold text-green-400">Has your order arrived?</p>
                            <p className="text-xs text-muted-foreground">
                              Confirming releases payment to the vendor.
                              Auto-confirms {order.shippingMethod === 'express' ? '2 days' : '8 days'} after shipping if you don't respond.
                            </p>
                          </div>
                          <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700 text-white shrink-0"
                            disabled={confirmDelivery.isPending}
                            onClick={() => confirmDelivery.mutate(order.id)}
                            data-testid={`button-confirm-delivery-${order.id}`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Confirm Delivery
                          </Button>
                        </div>
                      )}

                      {/* Feedback buttons for delivered orders */}
                      {isDelivered && order.items?.length > 0 && (
                        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                          <p className="text-sm font-semibold mb-3 text-primary">Leave a review for your items</p>
                          <div className="flex flex-wrap gap-2">
                            {order.items.map((item: any) => item.product && (
                              <a
                                key={item.id}
                                href={`/product/${item.product.slug}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium transition-colors"
                                data-testid={`button-feedback-${item.id}`}
                              >
                                <Star className="w-3 h-3" />
                                Review: {item.product.name}
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Order Chat (hidden when delivered) */}
                      {!isDelivered && chatOrderId === order.id && <OrderChat orderId={order.id} />}
                      {isDelivered && chatOrderId === order.id && (
                        <div className="border border-green-500/20 rounded-xl p-4 text-center text-sm text-muted-foreground bg-green-500/5">
                          <p>Your order has been delivered. Chat is now closed.</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </TabsContent>

          {/* Wallet Tab */}
          <TabsContent value="wallet" className="space-y-6">
            <div className="flex justify-between items-center">
              <p className="text-muted-foreground text-sm">Your wallet transaction history.</p>
              <Button size="sm" className="rounded-xl" onClick={() => setDepositOpen(true)} data-testid="button-top-up-wallet">
                <QrCode className="w-4 h-4 mr-2" /> Top Up via GCash / Maya
              </Button>
            </div>
            {historyLoading ? (
              <div className="space-y-4">{[1,2,3].map(i => <div key={i} className="h-16 bg-card rounded-xl animate-pulse" />)}</div>
            ) : history?.length === 0 ? (
              <div className="py-20 text-center border border-dashed border-border rounded-2xl">
                <Wallet className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-display font-semibold mb-2">No transactions</h3>
              </div>
            ) : (
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                {history?.map((tx: any, idx: number) => (
                  <div key={tx.id} className={`p-6 flex items-center justify-between ${idx !== history.length - 1 ? 'border-b border-border' : ''}`} data-testid={`tx-${tx.id}`}>
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.amount > 0 ? 'bg-primary/20 text-primary' : 'bg-destructive/20 text-destructive'}`}>
                        {tx.amount > 0 ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-medium">{tx.description}</p>
                        <p className="text-sm text-muted-foreground">{new Date(tx.createdAt!).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className={`font-bold text-lg ${tx.amount > 0 ? 'text-primary' : 'text-destructive'}`}>
                      {tx.amount > 0 ? '+' : ''}{formatPHP(tx.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Disputes Tab */}
          <TabsContent value="disputes" className="space-y-6">
            <div className="flex justify-between items-center">
              <p className="text-muted-foreground text-sm">Submit and track your disputes. Click "Chat" to message admin.</p>
              <div className="relative group">
                <Button
                  size="sm"
                  className="rounded-xl"
                  onClick={() => canOpenDispute && setDisputeOpen(true)}
                  disabled={!canOpenDispute}
                  data-testid="button-open-dispute"
                  title={canOpenDispute ? undefined : "Dispute available after an order has been shipped for 7+ days with no delivery confirmation."}
                >
                  <Plus className="w-4 h-4 mr-2" /> New Dispute
                </Button>
                {!canOpenDispute && (
                  <div className="absolute right-0 top-full mt-1 z-50 bg-popover border border-border rounded-lg px-3 py-2 text-xs text-muted-foreground w-64 hidden group-hover:block shadow-lg">
                    <Info className="w-3 h-3 inline mr-1" />Dispute available after an order has been shipped for 7+ days with no delivery confirmation.
                  </div>
                )}
              </div>
            </div>
            {disputesLoading ? (
              <div className="space-y-4">{[1,2].map(i => <div key={i} className="h-20 bg-card rounded-xl animate-pulse" />)}</div>
            ) : disputes?.length === 0 ? (
              <div className="py-20 text-center border border-dashed border-border rounded-2xl">
                <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-display font-semibold mb-2">No disputes</h3>
                <p className="text-muted-foreground">Submit a dispute if you have an issue with an order.</p>
              </div>
            ) : (
              disputes?.map((dispute: any) => <DisputeThread key={dispute.id} dispute={dispute} />)
            )}
          </TabsContent>
        </Tabs>
        </FadeIn>
      </div>

      {/* New Dispute Dialog */}
      <Dialog open={disputeOpen} onOpenChange={setDisputeOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle>Submit a Dispute</DialogTitle></DialogHeader>
          <form onSubmit={handleDisputeSubmit} className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Order ID (optional)</label>
              <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={disputeForm.orderId} onChange={e => setDisputeForm({ ...disputeForm, orderId: e.target.value })}>
                <option value="">No specific order</option>
                {orders?.map((o: any) => <option key={o.id} value={o.id}>{o.orderId}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Title</label>
              <Input required className="bg-background" value={disputeForm.title} onChange={e => setDisputeForm({ ...disputeForm, title: e.target.value })} placeholder="Brief summary..." data-testid="input-dispute-title" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Textarea required className="bg-background" value={disputeForm.description} onChange={e => setDisputeForm({ ...disputeForm, description: e.target.value })} placeholder="Describe your issue..." data-testid="input-dispute-description" />
            </div>
            <Button type="submit" className="w-full" disabled={createDispute.isPending} data-testid="button-submit-dispute">Submit Dispute</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* VIP Dialog */}
      <Dialog open={vipOpen} onOpenChange={setVipOpen}>
        <DialogContent className="bg-card border-border max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Crown className="w-5 h-5 text-yellow-400" /> Get VIP Access</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            {VIP_PLANS.map(plan => (
              <div
                key={plan.id}
                onClick={() => setSelectedVipPlan(plan.id)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${selectedVipPlan === plan.id ? 'border-yellow-500/60 bg-yellow-500/5' : 'border-border hover:border-border/80 bg-secondary/30'}`}
                data-testid={`vip-plan-${plan.id}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display font-bold">{plan.label}</span>
                  <div className="text-right">
                    <span className="font-bold text-yellow-400">{formatPHP(plan.price)}</span>
                    <span className="text-xs text-muted-foreground ml-1">/ {plan.duration}</span>
                  </div>
                </div>
                <ul className="space-y-1">
                  {plan.perks.map(perk => <li key={perk} className="text-xs text-muted-foreground">· {perk}</li>)}
                </ul>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">Will be deducted from your wallet balance.</p>
            <Button
              className="w-full bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 hover:bg-yellow-500/30"
              onClick={() => subscribeVip.mutate(selectedVipPlan)}
              disabled={subscribeVip.isPending}
              data-testid="button-confirm-vip"
            >
              <Crown className="w-4 h-4 mr-2" />
              {subscribeVip.isPending ? "Processing..." : `Subscribe — ${formatPHP(VIP_PLANS.find(p => p.id === selectedVipPlan)?.price || 0)}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Deposit / Top Up Dialog */}
      <Dialog open={depositOpen} onOpenChange={setDepositOpen}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5" /> Top Up Wallet
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="flex gap-2">
              {(['gcash', 'maya'] as const).map(m => (
                <button
                  key={m}
                  onClick={() => setDepositMethod(m)}
                  className={['flex-1 py-2 rounded-xl border text-sm font-semibold transition-all', depositMethod === m ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/40'].join(' ')}
                  data-testid={'button-method-' + m}
                >
                  {m === 'gcash' ? 'GCash' : 'Maya'}
                </button>
              ))}
            </div>
            <div className="bg-secondary/30 rounded-2xl p-4 text-center border border-border">
              {(() => {
                const qrData = depositMethod === 'gcash' ? siteConfig?.gcashQrData : siteConfig?.mayaQrData;
                const qrMime = depositMethod === 'gcash' ? siteConfig?.gcashQrMime : siteConfig?.mayaQrMime;
                const number = depositMethod === 'gcash' ? siteConfig?.gcashNumber : siteConfig?.mayaNumber;
                return (
                  <>
                    {qrData ? (
                      <img src={'data:' + qrMime + ';base64,' + qrData} alt="QR Code" className="w-40 h-40 mx-auto rounded-xl object-contain" />
                    ) : (
                      <div className="w-40 h-40 mx-auto rounded-xl bg-secondary flex items-center justify-center text-muted-foreground">
                        <QrCode className="w-10 h-10" />
                      </div>
                    )}
                    {number && <p className="mt-2 text-sm font-mono font-medium">{number}</p>}
                    <p className="text-xs text-muted-foreground mt-1">Send payment to this {depositMethod === 'gcash' ? 'GCash' : 'Maya'} account</p>
                  </>
                );
              })()}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Amount (PHP)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₱</span>
                <Input className="bg-background pl-7" type="number" min="50" step="1" placeholder="e.g. 500" value={depositAmount} onChange={e => setDepositAmount(e.target.value)} data-testid="input-deposit-amount" />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Reference Number <span className="text-muted-foreground text-xs">(from receipt)</span></label>
              <Input className="bg-background" placeholder="e.g. GCX-2024-123456" value={depositRef} onChange={e => setDepositRef(e.target.value)} data-testid="input-deposit-ref" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Screenshot <span className="text-muted-foreground text-xs">(optional)</span></label>
              {depositScreenshot ? (
                <div className="relative rounded-xl overflow-hidden border border-border">
                  <img src={'data:' + depositScreenshot.mime + ';base64,' + depositScreenshot.data} alt="Screenshot" className="w-full max-h-40 object-contain" />
                  <button onClick={() => setDepositScreenshot(null)} className="absolute top-2 right-2 bg-background/80 rounded-full p-1"><X className="w-3.5 h-3.5" /></button>
                </div>
              ) : (
                <label className="flex flex-col items-center gap-2 p-4 border border-dashed border-border rounded-xl cursor-pointer hover:border-primary/40 transition-colors">
                  <Upload className="w-6 h-6 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Click to upload screenshot</span>
                  <input type="file" accept="image/*" className="hidden" onChange={e => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = ev => {
                      const dataUrl = ev.target?.result as string;
                      const [header, data] = dataUrl.split(',');
                      const mime = header.match(/data:(.*);base64/)?.[1] || 'image/jpeg';
                      setDepositScreenshot({ data, mime });
                    };
                    reader.readAsDataURL(file);
                  }} />
                </label>
              )}
            </div>
            <Button
              className="w-full"
              disabled={submitDeposit.isPending || !depositAmount}
              onClick={() => {
                const amt = Math.round(parseFloat(depositAmount) * 100);
                if (isNaN(amt) || amt <= 0) { toast({ title: 'Invalid amount', variant: 'destructive' }); return; }
                submitDeposit.mutate({ amount: amt, method: depositMethod, referenceNumber: depositRef || undefined, screenshotData: depositScreenshot?.data, screenshotMime: depositScreenshot?.mime });
              }}
              data-testid="button-submit-deposit"
            >
              {submitDeposit.isPending ? 'Submitting...' : 'Submit Deposit Request'}
            </Button>
            <p className="text-xs text-muted-foreground text-center">Your wallet will be credited once the deposit is verified by our team.</p>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
