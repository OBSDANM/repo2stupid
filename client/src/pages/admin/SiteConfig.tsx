import { useState, useRef } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Settings, Upload, Image, Trash2, Save, Globe, Eye, QrCode, Plus, Minus, Truck, Percent } from "lucide-react";

type ShippingMethod = { id: string; name: string; description: string; fee: number };

function QrUploadSection({ label, qrData, qrMime, number, onUpload, onClear, onNumberChange, numberPlaceholder, testIdPrefix }: {
  label: string;
  qrData: string | null;
  qrMime: string | null;
  number: string;
  onUpload: (data: string, mime: string) => void;
  onClear: () => void;
  onNumberChange: (v: string) => void;
  numberPlaceholder: string;
  testIdPrefix: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      onUpload(result.split(',')[1], file.type);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold flex items-center gap-2"><QrCode className="w-4 h-4 text-primary" />{label}</h3>
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">Account Number / Name</label>
        <Input
          className="bg-background"
          value={number}
          onChange={e => onNumberChange(e.target.value)}
          placeholder={numberPlaceholder}
          data-testid={`input-${testIdPrefix}-number`}
        />
      </div>
      <div className="space-y-2">
        <label className="text-xs font-medium text-muted-foreground">QR Code Image</label>
        <div
          className="border-2 border-dashed border-border rounded-xl p-4 text-center cursor-pointer hover:border-primary/40 transition-colors"
          onClick={() => fileRef.current?.click()}
          data-testid={`dropzone-${testIdPrefix}-qr`}
        >
          {qrData ? (
            <div className="space-y-2">
              <img src={`data:${qrMime};base64,${qrData}`} className="w-24 h-24 mx-auto rounded-xl object-contain border border-border" alt="QR Preview" />
              <p className="text-xs text-green-400">QR uploaded. Click to change.</p>
            </div>
          ) : (
            <div className="space-y-1">
              <Upload className="w-6 h-6 mx-auto text-muted-foreground" />
              <p className="text-xs text-muted-foreground">Click to upload QR code</p>
            </div>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} data-testid={`input-${testIdPrefix}-qr-file`} />
        {qrData && (
          <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 w-full" onClick={onClear} data-testid={`button-clear-${testIdPrefix}-qr`}>
            <Trash2 className="w-3.5 h-3.5 mr-2" />Remove QR
          </Button>
        )}
      </div>
    </div>
  );
}

export default function AdminSiteConfig() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: config, isLoading } = useQuery({
    queryKey: ['/api/site-config'],
    queryFn: async () => {
      const res = await fetch('/api/site-config');
      if (!res.ok) return null;
      return res.json();
    }
  });

  const [siteName, setSiteName] = useState("");
  const [siteTagline, setSiteTagline] = useState("");
  const [collectionLabel, setCollectionLabel] = useState("");
  const [footerCopyright, setFooterCopyright] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoData, setLogoData] = useState<string | null>(null);
  const [logoMime, setLogoMime] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [uploadMode, setUploadMode] = useState<'url' | 'file'>('url');
  const [previewError, setPreviewError] = useState(false);

  const [gcashNumber, setGcashNumber] = useState("");
  const [gcashQrData, setGcashQrData] = useState<string | null>(null);
  const [gcashQrMime, setGcashQrMime] = useState<string | null>(null);
  const [mayaNumber, setMayaNumber] = useState("");
  const [mayaQrData, setMayaQrData] = useState<string | null>(null);
  const [mayaQrMime, setMayaQrMime] = useState<string | null>(null);
  const [vendorCommissionRate, setVendorCommissionRate] = useState(15);
  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([
    { id: "standard", name: "Standard", description: "3-5 Working Days", fee: 150 },
    { id: "express", name: "Express", description: "Next Day Delivery", fee: 300 },
  ]);
  const updateMethod = (idx: number, key: keyof ShippingMethod, val: string | number) =>
    setShippingMethods(prev => prev.map((m, i) => i === idx ? { ...m, [key]: val } : m));
  const removeMethod = (idx: number) =>
    setShippingMethods(prev => prev.filter((_, i) => i !== idx));
  const addMethod = () =>
    setShippingMethods(prev => [...prev, { id: `method-${Date.now()}`, name: "New Method", description: "", fee: 0 }]);

  if (config && !initialized) {
    setSiteName(config.siteName || "Cubesandseas");
    setSiteTagline(config.siteTagline || "");
    setCollectionLabel(config.collectionLabel || "");
    setFooterCopyright(config.footerCopyright || "");
    setLogoUrl(config.logoUrl || "");
    setGcashNumber(config.gcashNumber || "");
    setGcashQrData(config.gcashQrData || null);
    setGcashQrMime(config.gcashQrMime || null);
    setMayaNumber(config.mayaNumber || "");
    setMayaQrData(config.mayaQrData || null);
    setMayaQrMime(config.mayaQrMime || null);
    if (config.shippingMethods) {
      try {
        const dbMethods = JSON.parse(config.shippingMethods);
        setShippingMethods(dbMethods.map((m: any) => ({ ...m, fee: m.fee / 100 })));
      } catch {}
    }
    setVendorCommissionRate(config.vendorCommissionRate ?? 15);
    setInitialized(true);
  }

  const updateConfig = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/admin/site-config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/site-config'] });
      toast({ title: "Site configuration saved!" });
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
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Logo must be under 5MB.", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setLogoData(result.split(',')[1]);
      setLogoMime(file.type);
      setPreviewError(false);
    };
    reader.readAsDataURL(file);
  };

  const clearLogo = () => {
    setLogoData(null); setLogoMime(null); setLogoUrl(""); setPreviewError(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: any = {
      siteName,
      siteTagline: siteTagline || null,
      footerCopyright: footerCopyright || null,
      collectionLabel: collectionLabel || null,
      gcashNumber: gcashNumber || null,
      gcashQrData: gcashQrData || null,
      gcashQrMime: gcashQrMime || null,
      mayaNumber: mayaNumber || null,
      mayaQrData: mayaQrData || null,
      mayaQrMime: mayaQrMime || null,
      shippingMethods: JSON.stringify(shippingMethods.map(m => ({ ...m, fee: Math.round(Number(m.fee) * 100) }))),
      vendorCommissionRate: Math.min(100, Math.max(0, Math.round(Number(vendorCommissionRate)))),
    };
    if (uploadMode === 'file' && logoData) {
      payload.logoData = logoData; payload.logoMime = logoMime; payload.logoUrl = null;
    } else if (uploadMode === 'url') {
      payload.logoUrl = logoUrl || null; payload.logoData = null; payload.logoMime = null;
    }
    updateConfig.mutate(payload);
  };

  const currentLogoSrc = config?.logoData
    ? `data:${config.logoMime};base64,${config.logoData}`
    : config?.logoUrl || null;

  const newLogoPreview = uploadMode === 'file' && logoData
    ? `data:${logoMime};base64,${logoData}`
    : uploadMode === 'url' && logoUrl ? logoUrl : null;

  if (isLoading) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="p-8 max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <Settings className="w-7 h-7 text-primary" />Site Configuration
          </h1>
          <p className="text-muted-foreground mt-1">Customize your marketplace name, logo, branding, and payment QR codes.</p>
        </div>

        {/* Live preview */}
        <div className="glass-morphism rounded-2xl p-6 border border-primary/10">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-4 flex items-center gap-2">
            <Eye className="w-3.5 h-3.5" />Live Preview
          </p>
          <div className="flex items-center gap-4 p-4 bg-background/50 rounded-xl border border-border">
            <div className="w-12 h-12 rounded-2xl overflow-hidden bg-primary flex items-center justify-center shrink-0 shadow-xl shadow-primary/20">
              {(newLogoPreview && !previewError) ? (
                <img src={newLogoPreview} className="w-full h-full object-cover" alt="logo preview" onError={() => setPreviewError(true)} />
              ) : (currentLogoSrc && !previewError) ? (
                <img src={currentLogoSrc} className="w-full h-full object-cover" alt="current logo" onError={() => setPreviewError(true)} />
              ) : (
                <span className="font-display font-black text-2xl text-background">{(siteName || "C").charAt(0).toUpperCase()}</span>
              )}
            </div>
            <div>
              <p className="font-display font-black text-2xl tracking-tighter uppercase">{siteName || "Cubesandseas"}</p>
              {siteTagline && <p className="text-xs text-muted-foreground mt-0.5">{siteTagline}</p>}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Site Identity */}
          <div className="glass-morphism rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold flex items-center gap-2"><Globe className="w-4 h-4 text-primary" />Site Identity</h2>
            <div className="space-y-2">
              <label className="text-sm font-medium">Site Name *</label>
              <Input required className="bg-background" value={siteName} onChange={e => setSiteName(e.target.value)} placeholder="Cubesandseas" data-testid="input-site-name" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Tagline <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Input className="bg-background" value={siteTagline} onChange={e => setSiteTagline(e.target.value)} placeholder="Your one-stop marketplace" data-testid="input-site-tagline" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Collection Nav Label <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Input className="bg-background" value={collectionLabel} onChange={e => setCollectionLabel(e.target.value)} placeholder="The Collection" data-testid="input-collection-label" />
              <p className="text-xs text-muted-foreground">Navigation label for the shop section. Defaults to "The Collection".</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Footer Copyright Text <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Input className="bg-background" value={footerCopyright} onChange={e => setFooterCopyright(e.target.value)} placeholder="All rights reserved." data-testid="input-footer-copyright" />
              <p className="text-xs text-muted-foreground">Appears next to the year in the footer.</p>
            </div>
          </div>

          {/* Logo Upload */}
          <div className="glass-morphism rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold flex items-center gap-2"><Image className="w-4 h-4 text-primary" />Site Logo</h2>
            {currentLogoSrc && (
              <div className="flex items-center gap-4 p-4 bg-secondary/50 rounded-xl border border-border">
                <img src={currentLogoSrc} className="w-14 h-14 rounded-xl object-cover border border-border" alt="Current logo" />
                <div>
                  <p className="text-sm font-medium">Current Logo</p>
                  <p className="text-xs text-muted-foreground">Saved and live on site</p>
                </div>
              </div>
            )}
            <div className="flex gap-1 p-1 bg-background border border-border rounded-xl w-fit">
              <button type="button" onClick={() => setUploadMode('url')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${uploadMode === 'url' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`} data-testid="tab-logo-url">URL</button>
              <button type="button" onClick={() => setUploadMode('file')} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${uploadMode === 'file' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`} data-testid="tab-logo-file">Upload File</button>
            </div>
            {uploadMode === 'url' ? (
              <div className="space-y-2">
                <label className="text-sm font-medium">Logo Image URL</label>
                <Input className="bg-background" value={logoUrl} onChange={e => { setLogoUrl(e.target.value); setPreviewError(false); }} placeholder="https://example.com/logo.png" data-testid="input-logo-url" />
                <p className="text-xs text-muted-foreground">Paste a direct link to your logo image (PNG, JPG, SVG, WEBP).</p>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="text-sm font-medium">Upload Logo File</label>
                <div className="border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer hover:border-primary/40 transition-colors" onClick={() => fileRef.current?.click()} data-testid="dropzone-logo">
                  {logoData ? (
                    <div className="space-y-3">
                      <img src={`data:${logoMime};base64,${logoData}`} className="w-20 h-20 mx-auto rounded-xl object-cover border border-border" alt="New logo" />
                      <p className="text-xs text-green-400 font-medium">New logo ready to save. Click to change.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">Click to upload a logo image</p>
                      <p className="text-xs text-muted-foreground">PNG, JPG, SVG, WEBP — max 5MB</p>
                    </div>
                  )}
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} data-testid="input-logo-file" />
                {(logoData || currentLogoSrc) && (
                  <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 w-full" onClick={clearLogo} data-testid="button-clear-logo">
                    <Trash2 className="w-3.5 h-3.5 mr-2" />Remove Logo
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* GCash / Maya Payment QR Codes */}
          <div className="glass-morphism rounded-2xl p-6 space-y-6">
            <h2 className="font-semibold flex items-center gap-2"><QrCode className="w-4 h-4 text-primary" />Payment QR Codes</h2>
            <p className="text-xs text-muted-foreground">These QR codes and account numbers are shown to users when they top up their wallet via GCash or Maya.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <QrUploadSection
                label="GCash"
                qrData={gcashQrData}
                qrMime={gcashQrMime}
                number={gcashNumber}
                onUpload={(data, mime) => { setGcashQrData(data); setGcashQrMime(mime); }}
                onClear={() => { setGcashQrData(null); setGcashQrMime(null); }}
                onNumberChange={setGcashNumber}
                numberPlaceholder="e.g. 09XX-XXX-XXXX"
                testIdPrefix="gcash"
              />
              <QrUploadSection
                label="Maya"
                qrData={mayaQrData}
                qrMime={mayaQrMime}
                number={mayaNumber}
                onUpload={(data, mime) => { setMayaQrData(data); setMayaQrMime(mime); }}
                onClear={() => { setMayaQrData(null); setMayaQrMime(null); }}
                onNumberChange={setMayaNumber}
                numberPlaceholder="e.g. 09XX-XXX-XXXX"
                testIdPrefix="maya"
              />
            </div>
          </div>

          {/* Platform Commission */}
          <div className="glass-morphism rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-semibold flex items-center gap-2"><Percent className="w-4 h-4 text-primary" />Platform Commission Rate</h2>
              <p className="text-xs text-muted-foreground mt-1">Percentage deducted from vendor payouts when a buyer confirms delivery.</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative flex-1 max-w-[160px]">
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={vendorCommissionRate}
                  onChange={e => setVendorCommissionRate(Number(e.target.value))}
                  className="bg-background pr-8"
                  data-testid="input-commission-rate"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">%</span>
              </div>
              <div className="text-sm text-muted-foreground">
                Vendor receives <span className="text-foreground font-semibold">{100 - Math.min(100, Math.max(0, Number(vendorCommissionRate) || 0))}%</span> of each sale
              </div>
            </div>
            <div className="flex gap-3 text-xs text-muted-foreground bg-background/40 rounded-xl p-3 border border-border">
              <Percent className="w-3.5 h-3.5 shrink-0 mt-0.5 text-primary" />
              <span>Example: for a ₱1,000 item — platform earns <strong className="text-foreground">₱{Math.round(1000 * (Math.min(100, Math.max(0, Number(vendorCommissionRate) || 0)) / 100)).toLocaleString()}</strong>, vendor receives <strong className="text-foreground">₱{Math.round(1000 * (1 - Math.min(100, Math.max(0, Number(vendorCommissionRate) || 0)) / 100)).toLocaleString()}</strong></span>
            </div>
          </div>

          {/* Shipping Methods */}
          <div className="glass-morphism rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold flex items-center gap-2"><Truck className="w-4 h-4 text-primary" />Shipping Methods</h2>
              <Button type="button" size="sm" variant="outline" className="rounded-lg h-8" onClick={addMethod} data-testid="button-add-shipping-method">
                <Plus className="w-3.5 h-3.5 mr-1.5" />Add Method
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">These shipping methods appear at checkout. Fees are in Philippine Pesos (₱).</p>
            {shippingMethods.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4 border border-dashed border-border rounded-xl">No shipping methods configured.</p>
            )}
            {shippingMethods.map((m, idx) => (
              <div key={m.id} className="flex flex-col sm:flex-row gap-3 p-4 border border-border rounded-xl bg-background/30" data-testid={`row-shipping-method-${idx}`}>
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Name</label>
                    <Input
                      value={m.name}
                      onChange={e => updateMethod(idx, 'name', e.target.value)}
                      placeholder="e.g. Standard"
                      className="h-9"
                      data-testid={`input-shipping-name-${idx}`}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Description</label>
                    <Input
                      value={m.description}
                      onChange={e => updateMethod(idx, 'description', e.target.value)}
                      placeholder="e.g. 3-5 Working Days"
                      className="h-9"
                      data-testid={`input-shipping-description-${idx}`}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Fee (₱)</label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={m.fee}
                      onChange={e => updateMethod(idx, 'fee', parseFloat(e.target.value) || 0)}
                      placeholder="150.00"
                      className="h-9"
                      data-testid={`input-shipping-fee-${idx}`}
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10 self-end h-9 px-3 shrink-0"
                  onClick={() => removeMethod(idx)}
                  data-testid={`button-remove-shipping-method-${idx}`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>

          <Button type="submit" className="w-full h-12" disabled={updateConfig.isPending} data-testid="button-save-config">
            {updateConfig.isPending ? "Saving..." : <><Save className="w-4 h-4 mr-2" />Save Configuration</>}
          </Button>
        </form>
      </div>
    </AdminLayout>
  );
}
