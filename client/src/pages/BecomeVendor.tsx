import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Store, Wallet, Shield, ArrowRight, CheckCircle, Upload, QrCode, Clock, XCircle } from "lucide-react";
import { useVendorApplicationStatus } from "@/hooks/use-shop";

export default function BecomeVendor() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [step, setStep] = useState<'form' | 'qr' | 'done'>('form');
  const [shopName, setShopName] = useState("");
  const [shopDescription, setShopDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [screenshotData, setScreenshotData] = useState<string>("");
  const [screenshotMime, setScreenshotMime] = useState<string>("");
  const [pendingData, setPendingData] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: appStatus, isLoading: appLoading } = useVendorApplicationStatus();

  const maxPriceCents = maxPrice ? Math.round(parseFloat(maxPrice) * 100) : 0;

  if (user && (user.role === 'vendor' || user.role === 'admin')) {
    setLocation('/vendor');
    return null;
  }
  if (!user) {
    setLocation('/login');
    return null;
  }

  const submitMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/become-vendor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/become-vendor/status'] });
      setStep('done');
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: "Invalid file", description: "Please upload an image file.", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      setScreenshotData(base64);
      setScreenshotMime(file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!maxPriceCents || maxPriceCents <= 0) {
      toast({ title: "Invalid amount", description: "Enter your maximum product price.", variant: "destructive" });
      return;
    }
    setPendingData({ shopName, shopDescription: shopDescription || undefined, logoUrl: logoUrl || undefined, maxProductPrice: maxPriceCents });
    setStep('qr');
  };

  const handleSubmitApplication = () => {
    if (!screenshotData) {
      toast({ title: "Screenshot required", description: "Please upload your GCash/Maya payment screenshot.", variant: "destructive" });
      return;
    }
    submitMutation.mutate({ ...pendingData, screenshotData, screenshotMime });
  };

  // Show existing application status
  if (!appLoading && appStatus) {
    if (appStatus.status === 'pending') {
      return (
        <Layout>
          <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6">
            <div className="w-16 h-16 bg-yellow-500/10 border border-yellow-500/20 rounded-2xl flex items-center justify-center mx-auto">
              <Clock className="w-8 h-8 text-yellow-400" />
            </div>
            <h1 className="font-display text-3xl font-bold">Application Pending</h1>
            <p className="text-muted-foreground">Your vendor application for <strong>{appStatus.shopName}</strong> is under review. We'll notify you once it's processed.</p>
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">
              <p className="text-sm text-yellow-400">Applications are typically reviewed within 24 hours.</p>
            </div>
          </div>
        </Layout>
      );
    }
    if (appStatus.status === 'rejected') {
      return (
        <Layout>
          <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6">
            <div className="w-16 h-16 bg-destructive/10 border border-destructive/20 rounded-2xl flex items-center justify-center mx-auto">
              <XCircle className="w-8 h-8 text-destructive" />
            </div>
            <h1 className="font-display text-3xl font-bold">Application Rejected</h1>
            <p className="text-muted-foreground">Your vendor application was rejected.</p>
            {appStatus.adminNote && (
              <div className="bg-secondary/50 rounded-xl p-4 text-left">
                <p className="text-sm text-muted-foreground mb-1">Admin Note:</p>
                <p className="text-sm">{appStatus.adminNote}</p>
              </div>
            )}
            <p className="text-sm text-muted-foreground">You may submit a new application if you believe this was in error.</p>
          </div>
        </Layout>
      );
    }
  }

  if (step === 'done') {
    return (
      <Layout>
        <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6">
          <div className="w-16 h-16 bg-green-500/10 border border-green-500/20 rounded-2xl flex items-center justify-center mx-auto">
            <CheckCircle className="w-8 h-8 text-green-400" />
          </div>
          <h1 className="font-display text-3xl font-bold">Application Submitted!</h1>
          <p className="text-muted-foreground">Your vendor application is now pending review. You'll be able to start selling once approved by an admin.</p>
          <Button onClick={() => setLocation('/')} className="w-full max-w-sm">Return to Store</Button>
        </div>
      </Layout>
    );
  }

  if (step === 'qr') {
    return (
      <Layout>
        <div className="max-w-xl mx-auto px-4 py-16 space-y-6">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 bg-primary/10 border border-primary/20 rounded-2xl flex items-center justify-center mx-auto">
              <QrCode className="w-8 h-8 text-primary" />
            </div>
            <h1 className="font-display text-3xl font-bold">Pay Your Vendor Bond</h1>
            <p className="text-muted-foreground">Send <strong className="text-primary">{formatPHP(maxPriceCents)}</strong> via GCash or Maya to register your shop.</p>
          </div>

          <div className="glass-morphism rounded-2xl p-6 space-y-4">
            <div className="bg-secondary rounded-xl p-6 flex items-center justify-center border border-border">
              <div className="text-center space-y-3">
                <div className="w-40 h-40 bg-white rounded-xl flex items-center justify-center mx-auto">
                  {/* QR code placeholder */}
                  <div className="w-32 h-32 bg-black/10 rounded-lg flex items-center justify-center">
                    <QrCode className="w-20 h-20 text-black/70" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Scan with GCash or Maya</p>
                <div className="text-sm font-mono font-bold text-primary">09XX-XXX-XXXX</div>
                <div className="text-xs text-muted-foreground">Cubesandseas Marketplace</div>
              </div>
            </div>

            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-sm space-y-1">
              <p className="font-semibold">Bond Amount: <span className="text-primary">{formatPHP(maxPriceCents)}</span></p>
              <p className="text-muted-foreground">This amount is held as security and limits your maximum product price.</p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium flex items-center gap-2">
                <Upload className="w-3.5 h-3.5" />Upload Payment Screenshot *
              </label>
              <div
                className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary/40 transition-colors"
                onClick={() => fileRef.current?.click()}
                data-testid="dropzone-screenshot"
              >
                {screenshotData ? (
                  <div className="space-y-2">
                    <img
                      src={`data:${screenshotMime};base64,${screenshotData}`}
                      className="max-h-40 mx-auto rounded-lg"
                      alt="Screenshot"
                    />
                    <p className="text-xs text-green-400">Screenshot uploaded. Click to change.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Click to upload your GCash or Maya receipt</p>
                    <p className="text-xs text-muted-foreground">PNG, JPG, WEBP accepted</p>
                  </div>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
                data-testid="input-screenshot"
              />
            </div>

            <Button
              className="w-full h-12"
              onClick={handleSubmitApplication}
              disabled={submitMutation.isPending || !screenshotData}
              data-testid="button-submit-application"
            >
              {submitMutation.isPending ? "Submitting..." : <>Submit Application <ArrowRight className="w-4 h-4 ml-2" /></>}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setStep('form')}>Go Back</Button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-16 space-y-8">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-primary/10 border border-primary/20 rounded-2xl flex items-center justify-center mx-auto">
            <Store className="w-8 h-8 text-primary" />
          </div>
          <h1 className="font-display text-4xl font-bold">Become a Vendor</h1>
          <p className="text-muted-foreground">Start selling on Cubesandseas. Submit your application and get approved by our team.</p>
        </div>

        <div className="glass-morphism rounded-2xl p-6 space-y-4">
          <h2 className="font-semibold text-sm uppercase tracking-widest text-muted-foreground">How It Works</h2>
          <div className="space-y-3">
            {[
              { icon: Store, text: "Fill in your shop details — name, description, and logo." },
              { icon: Shield, text: "Set your maximum product price. This determines your vendor bond amount." },
              { icon: QrCode, text: "Pay your bond via GCash or Maya by scanning our QR code and uploading the receipt." },
              { icon: CheckCircle, text: "Wait for admin approval. Once approved, start listing products and earning!" },
            ].map(({ icon: Icon, text }, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="glass-morphism rounded-2xl p-6 space-y-5">
          <h2 className="font-semibold">Shop Details</h2>

          <div className="space-y-2">
            <label className="text-sm font-medium">Shop Name *</label>
            <Input required className="bg-background" placeholder="My Awesome Store" value={shopName} onChange={e => setShopName(e.target.value)} data-testid="input-shop-name" />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Shop Description</label>
            <Textarea className="bg-background" placeholder="Tell buyers about your shop..." value={shopDescription} onChange={e => setShopDescription(e.target.value)} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Logo URL (optional)</label>
            <Input className="bg-background" placeholder="https://..." value={logoUrl} onChange={e => setLogoUrl(e.target.value)} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Maximum Product Price (USD) *</label>
            <p className="text-xs text-muted-foreground">The most expensive product you plan to sell. This amount is your vendor bond.</p>
            <Input required type="number" step="0.01" min="1" className="bg-background" placeholder="e.g. 10000" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} data-testid="input-max-price" />
          </div>

          {maxPriceCents > 0 && (
            <div className="p-4 rounded-xl border bg-primary/5 border-primary/20">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Bond Amount</span>
                <span className="font-bold text-primary">{formatPHP(maxPriceCents)}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">You'll pay this amount via GCash/Maya on the next step.</p>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={!maxPriceCents || maxPriceCents <= 0} data-testid="button-next-qr">
            Continue to Payment <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </form>
      </div>
    </Layout>
  );
}
