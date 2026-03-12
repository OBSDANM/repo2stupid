import { useState } from "react";
import { useLocation, Link } from "wouter";
import { Layout } from "@/components/Layout";
import { FadeIn } from "@/components/FadeIn";
import { useCart } from "@/hooks/use-cart";
import { useAuth } from "@/hooks/use-auth";
import { useCreateOrder } from "@/hooks/use-orders";
import { formatPHP } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { Shield, Wallet, AlertCircle, CheckCircle2, QrCode } from "lucide-react";

const DEFAULT_METHODS = [
  { id: "standard", name: "Standard", description: "3-5 Working Days", fee: 15000 },
  { id: "express", name: "Express", description: "Next Day Delivery", fee: 30000 },
];

export default function Checkout() {
  const [, setLocation] = useLocation();
  const { items, getSubtotal, clearCart } = useCart();
  const { user } = useAuth();
  const createOrder = useCreateOrder();
  const { toast } = useToast();

  const { data: shippingMethodsList } = useQuery<typeof DEFAULT_METHODS>({
    queryKey: ['/api/shipping-methods'],
    queryFn: async () => {
      const res = await fetch('/api/shipping-methods');
      if (!res.ok) return DEFAULT_METHODS;
      return res.json();
    },
    staleTime: 60_000,
  });
  const methods = shippingMethodsList ?? DEFAULT_METHODS;

  const [shippingDetails, setShippingDetails] = useState({
    fullName: "", address: "", city: "", province: "", zipCode: "", phone: ""
  });
  const [shippingMethod, setShippingMethod] = useState("standard");

  const subtotal = getSubtotal();
  const selectedMethod = methods.find(m => m.id === shippingMethod) ?? methods[0];
  const shippingFee = selectedMethod?.fee ?? 0;
  const vipDiscount = user?.isVip ? Math.floor(subtotal * 0.05) : 0;
  const total = subtotal + shippingFee - vipDiscount;
  const hasEnoughBalance = user ? user.walletBalance >= total : false;
  const deficit = total - (user?.walletBalance || 0);

  if (!user) { setLocation("/login"); return null; }
  if (items.length === 0) { setLocation("/cart"); return null; }

  const handleCheckout = async () => {
    const fullAddress = `${shippingDetails.fullName} | ${shippingDetails.address}, ${shippingDetails.city}, ${shippingDetails.province}, ${shippingDetails.zipCode} | PN: ${shippingDetails.phone}`;
    if (!shippingDetails.address || !shippingDetails.fullName || !shippingDetails.phone) {
      toast({ title: "Error", description: "Please complete all required shipping fields", variant: "destructive" });
      return;
    }
    if (!hasEnoughBalance) {
      toast({ title: "Insufficient Balance", description: "Please top up your wallet from the Dashboard first.", variant: "destructive" });
      return;
    }
    try {
      const order = await createOrder.mutateAsync({
        shippingAddress: fullAddress, shippingMethod,
        items: items.map(i => ({ productId: i.product.id, quantity: i.quantity }))
      });
      clearCart();
      toast({ title: "Order Confirmed!", description: `Order ${order.orderId} has been placed.` });
      setLocation("/dashboard");
    } catch (err: any) {
      toast({ title: "Checkout Failed", description: err.message, variant: "destructive" });
    }
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-24">
        <FadeIn>
          <h1 className="font-display text-5xl md:text-7xl font-black mb-16 uppercase tracking-tighter">Checkout</h1>
        </FadeIn>
        <div className="flex flex-col lg:flex-row gap-12">

          {/* Left Form */}
          <div className="w-full lg:w-2/3 space-y-12">
            <FadeIn delay={0.1}>
            <section className="glass-morphism p-10 rounded-[3rem]">
              <h2 className="font-display text-2xl font-bold mb-10 flex items-center gap-4">
                <span className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-sm font-bold">01</span>
                Shipping Destination
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <Label className="text-muted-foreground ml-1">Full Name</Label>
                  <Input placeholder="John Doe" className="bg-background/40 border-white/5 h-14 rounded-2xl" value={shippingDetails.fullName} onChange={e => setShippingDetails({...shippingDetails, fullName: e.target.value})} data-testid="input-full-name" />
                </div>
                <div className="space-y-3">
                  <Label className="text-muted-foreground ml-1">Phone Number</Label>
                  <Input placeholder="0917XXXXXXX" className="bg-background/40 border-white/5 h-14 rounded-2xl" value={shippingDetails.phone} onChange={e => setShippingDetails({...shippingDetails, phone: e.target.value})} data-testid="input-phone" />
                </div>
                <div className="space-y-3 md:col-span-2">
                  <Label className="text-muted-foreground ml-1">Street Address</Label>
                  <Input placeholder="Unit #, Building, Street Name" className="bg-background/40 border-white/5 h-14 rounded-2xl" value={shippingDetails.address} onChange={e => setShippingDetails({...shippingDetails, address: e.target.value})} data-testid="input-address" />
                </div>
                <div className="space-y-3">
                  <Label className="text-muted-foreground ml-1">City</Label>
                  <Input placeholder="Makati City" className="bg-background/40 border-white/5 h-14 rounded-2xl" value={shippingDetails.city} onChange={e => setShippingDetails({...shippingDetails, city: e.target.value})} />
                </div>
                <div className="space-y-3">
                  <Label className="text-muted-foreground ml-1">Province</Label>
                  <Input placeholder="Metro Manila" className="bg-background/40 border-white/5 h-14 rounded-2xl" value={shippingDetails.province} onChange={e => setShippingDetails({...shippingDetails, province: e.target.value})} />
                </div>
                <div className="space-y-3">
                  <Label className="text-muted-foreground ml-1">Zip Code</Label>
                  <Input placeholder="1200" className="bg-background/40 border-white/5 h-14 rounded-2xl" value={shippingDetails.zipCode} onChange={e => setShippingDetails({...shippingDetails, zipCode: e.target.value})} />
                </div>
              </div>
            </section>
            </FadeIn>

            <FadeIn delay={0.2}>
            <section className="glass-morphism p-10 rounded-[3rem]">
              <h2 className="font-display text-2xl font-bold mb-10 flex items-center gap-4">
                <span className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-sm font-bold">02</span>
                Shipping Method
              </h2>
              <RadioGroup value={shippingMethod} onValueChange={setShippingMethod} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {methods.map(m => (
                  <div
                    key={m.id}
                    className={`relative flex items-center justify-between p-6 border rounded-[2rem] cursor-pointer transition-all duration-300 ${shippingMethod === m.id ? 'border-primary bg-primary/5 shadow-[0_0_30px_rgba(170,170,170,0.1)]' : 'border-white/5 bg-background/20 hover:border-white/20'}`}
                    onClick={() => setShippingMethod(m.id)}
                    data-testid={`option-shipping-${m.id}`}
                  >
                    <div className="flex items-center gap-4">
                      <RadioGroupItem value={m.id} id={m.id} className="border-white/20" />
                      <div>
                        <Label htmlFor={m.id} className="cursor-pointer font-bold text-lg block">{m.name}</Label>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">{m.description}</span>
                      </div>
                    </div>
                    <span className="font-black text-primary">{formatPHP(m.fee)}</span>
                  </div>
                ))}
              </RadioGroup>
            </section>
            </FadeIn>

            <FadeIn delay={0.3}>
            <section className="glass-morphism p-10 rounded-[3rem]">
              <h2 className="font-display text-2xl font-bold mb-10 flex items-center gap-4">
                <span className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-sm font-bold">03</span>
                Payment
              </h2>
              <div className="p-8 border border-primary/20 bg-primary/5 rounded-[2rem] flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 rounded-full bg-background/60 flex items-center justify-center shrink-0 border border-white/5">
                    <Wallet className="w-8 h-8 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-black text-xl uppercase tracking-tighter">Cubesandseas Wallet</h3>
                    <p className="text-muted-foreground font-medium">Balance: <span className={hasEnoughBalance ? "text-foreground" : "text-destructive font-bold"}>{formatPHP(user.walletBalance)}</span></p>
                  </div>
                </div>
                <div className="flex items-center gap-2 px-6 py-3 rounded-full bg-background/40 border border-white/5 text-xs font-bold uppercase tracking-widest">
                  <CheckCircle2 className="w-4 h-4 text-primary" /> Instant Verification
                </div>
              </div>
              {!hasEnoughBalance && (
                <div className="mt-6 p-6 bg-yellow-500/10 border border-yellow-500/30 rounded-[1.5rem] flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <AlertCircle className="w-6 h-6 shrink-0 text-yellow-400 mt-0.5 sm:mt-0" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-yellow-400">Insufficient balance — short by {formatPHP(Math.max(0, deficit))}</p>
                    <p className="text-xs mt-1 text-yellow-400/70">Top up your wallet from your Dashboard to complete this purchase.</p>
                  </div>
                  <Link href="/dashboard">
                    <Button size="sm" className="shrink-0" data-testid="button-topup-from-checkout">
                      <QrCode className="w-4 h-4 mr-2" /> Top Up Wallet
                    </Button>
                  </Link>
                </div>
              )}
            </section>
            </FadeIn>
          </div>

          {/* Right Summary */}
          <FadeIn delay={0.2} direction="left" className="w-full lg:w-1/3">
            <div className="glass-morphism rounded-[3rem] p-10 sticky top-32">
              <h2 className="font-display text-2xl font-black mb-8 uppercase tracking-tighter">Order Summary</h2>
              <div className="space-y-6 mb-8 pb-8 border-b border-white/5 max-h-[30vh] overflow-y-auto custom-scrollbar">
                {items.map(i => (
                  <div key={i.product.id} className="flex justify-between items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm truncate">{i.product.name}</p>
                      <p className="text-xs text-muted-foreground uppercase tracking-widest mt-1">QTY: {i.quantity}</p>
                    </div>
                    <span className="font-black text-sm shrink-0">{formatPHP(i.product.price * i.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-4 mb-10">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground font-medium">Subtotal</span>
                  <span className="font-bold">{formatPHP(subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground font-medium">Shipping</span>
                  <span className="font-bold">{formatPHP(shippingFee)}</span>
                </div>
                {vipDiscount > 0 && (
                  <div className="flex justify-between text-sm text-green-400">
                    <span className="font-medium">VIP Discount (5%)</span>
                    <span className="font-bold">-{formatPHP(vipDiscount)}</span>
                  </div>
                )}
                <div className="pt-6 mt-6 border-t border-white/10 flex justify-between items-end">
                  <span className="font-display text-lg font-bold uppercase tracking-tighter">Total Amount</span>
                  <span className="font-display text-3xl font-black text-primary leading-none">{formatPHP(total)}</span>
                </div>
              </div>
              <Button
                size="lg"
                className="w-full h-16 rounded-2xl text-lg font-black uppercase tracking-widest shadow-2xl shadow-primary/20 transition-all hover:scale-[1.02] active:scale-95"
                onClick={handleCheckout}
                disabled={createOrder.isPending || !hasEnoughBalance}
                data-testid="button-checkout"
              >
                {createOrder.isPending ? "Validating..." : "Confirm & Pay"}
              </Button>
              {!hasEnoughBalance && (
                <Link href="/dashboard">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full h-14 rounded-2xl mt-3 font-bold uppercase tracking-widest"
                    data-testid="button-goto-dashboard-topup"
                  >
                    <QrCode className="w-4 h-4 mr-2" /> Top Up Wallet
                  </Button>
                </Link>
              )}
              <div className="mt-6 flex items-center justify-center gap-3 text-[10px] text-muted-foreground uppercase font-black tracking-[0.2em]">
                <Shield className="w-3.5 h-3.5" /> Encrypted Transaction
              </div>
            </div>
          </FadeIn>
        </div>
      </div>
    </Layout>
  );
}
