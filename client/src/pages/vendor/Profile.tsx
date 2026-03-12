import { useState, useRef } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Store, User, Save, Camera, Palette, RotateCcw, Package, Zap, Upload, X, Link } from "lucide-react";
import { formatPHP } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const DEFAULTS = {
  cardTextColor: "",
  cardBgColor: "",
  cardBorderRadius: 12,
  modalBgColor: "",
  modalAccentColor: "",
};

const MAX_SIZE_BYTES = 2 * 1024 * 1024;
const OUTPUT_MAX_PX = 512;

function resizeAndEncode(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > OUTPUT_MAX_PX || height > OUTPUT_MAX_PX) {
          if (width >= height) {
            height = Math.round((height / width) * OUTPUT_MAX_PX);
            width = OUTPUT_MAX_PX;
          } else {
            width = Math.round((width / height) * OUTPUT_MAX_PX);
            height = OUTPUT_MAX_PX;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = src;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function VendorProfile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: vendor, isLoading } = useQuery({
    queryKey: ['/api/vendor/profile'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/profile', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to load profile");
      return res.json();
    }
  });

  const [shopName, setShopName] = useState("");
  const [shopDescription, setShopDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoMode, setLogoMode] = useState<"upload" | "url">("upload");
  const [uploading, setUploading] = useState(false);
  const [username, setUsername] = useState("");
  const [cardTextColor, setCardTextColor] = useState(DEFAULTS.cardTextColor);
  const [cardBgColor, setCardBgColor] = useState(DEFAULTS.cardBgColor);
  const [cardBorderRadius, setCardBorderRadius] = useState(DEFAULTS.cardBorderRadius);
  const [modalBgColor, setModalBgColor] = useState(DEFAULTS.modalBgColor);
  const [modalAccentColor, setModalAccentColor] = useState(DEFAULTS.modalAccentColor);
  const [initialized, setInitialized] = useState(false);

  if (vendor && !initialized) {
    setShopName(vendor.shopName || "");
    setShopDescription(vendor.shopDescription || "");
    setLogoUrl(vendor.logoUrl || "");
    setUsername(user?.username || "");
    setCardTextColor(vendor.cardTextColor || DEFAULTS.cardTextColor);
    setCardBgColor(vendor.cardBgColor || DEFAULTS.cardBgColor);
    setCardBorderRadius(vendor.cardBorderRadius ?? DEFAULTS.cardBorderRadius);
    setModalBgColor(vendor.modalBgColor || DEFAULTS.modalBgColor);
    setModalAccentColor(vendor.modalAccentColor || DEFAULTS.modalAccentColor);
    if (vendor.logoUrl && !vendor.logoUrl.startsWith("data:")) setLogoMode("url");
    setInitialized(true);
  }

  const updateProfile = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/vendor/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/vendor/profile'] });
      qc.invalidateQueries({ queryKey: ['/api/auth/me'] });
      qc.invalidateQueries({ queryKey: ['/api/vendors'] });
      toast({ title: "Profile updated successfully!" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file type", description: "Please select an image file (JPG, PNG, GIF, WebP, SVG, etc.)", variant: "destructive" });
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      toast({ title: "File too large", description: "Image will be resized automatically." });
    }
    setUploading(true);
    try {
      const encoded = await resizeAndEncode(file);
      setLogoUrl(encoded);
      toast({ title: "Image ready", description: "Save your profile to apply the new logo." });
    } catch {
      toast({ title: "Failed to process image", description: "Please try a different file.", variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: any = {
      shopName, shopDescription, logoUrl,
      cardTextColor: cardTextColor || null,
      cardBgColor: cardBgColor || null,
      cardBorderRadius,
      modalBgColor: modalBgColor || null,
      modalAccentColor: modalAccentColor || null,
    };
    if (username && username !== user?.username) payload.username = username;
    updateProfile.mutate(payload);
  };

  const resetAppearance = () => {
    setCardTextColor(DEFAULTS.cardTextColor);
    setCardBgColor(DEFAULTS.cardBgColor);
    setCardBorderRadius(DEFAULTS.cardBorderRadius);
    setModalBgColor(DEFAULTS.modalBgColor);
    setModalAccentColor(DEFAULTS.modalAccentColor);
  };

  const cardStyle: React.CSSProperties = {
    ...(cardBgColor ? { background: cardBgColor } : {}),
    ...(cardTextColor ? { color: cardTextColor } : {}),
    borderRadius: `${cardBorderRadius}px`,
  };

  const modalBg = modalBgColor || "#1c1c1e";
  const accentBg = modalAccentColor || "rgba(255,255,255,0.06)";

  if (isLoading) return <VendorLayout><div className="p-8">Loading...</div></VendorLayout>;

  return (
    <VendorLayout>
      <div className="p-8 max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">Shop Profile</h1>
          <p className="text-muted-foreground">Manage your vendor shop information and account settings.</p>
        </div>

        {/* Profile preview */}
        <div className="glass-morphism rounded-2xl p-6 flex items-start gap-6">
          <div className="w-20 h-20 rounded-2xl bg-secondary border border-border overflow-hidden shrink-0 flex items-center justify-center">
            {logoUrl ? (
              <img src={logoUrl} className="w-full h-full object-cover" alt="Shop logo" />
            ) : (
              <Store className="w-8 h-8 text-muted-foreground" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-display font-bold text-xl">{shopName || "Your Shop Name"}</p>
            <p className="text-sm text-muted-foreground mt-1">{shopDescription || "No description yet"}</p>
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <span>Balance: <span className="text-primary font-bold">{formatPHP(vendor?.walletBalance || 0)}</span></span>
              <span>Pending: <span className="text-yellow-400 font-bold">{formatPHP(vendor?.pendingBalance || 0)}</span></span>
              {vendor?.maxProductPrice && <span>Max Price: <span className="font-bold">{formatPHP(vendor.maxProductPrice)}</span></span>}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Account section */}
          <div className="glass-morphism rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold flex items-center gap-2"><User className="w-4 h-4" />Account</h2>
            <div className="space-y-2">
              <label className="text-sm font-medium">Username</label>
              <Input
                className="bg-background"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Your username"
                data-testid="input-username"
              />
              <p className="text-xs text-muted-foreground">Changing your username will update how you appear across the platform.</p>
            </div>
          </div>

          {/* Shop section */}
          <div className="glass-morphism rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold flex items-center gap-2"><Store className="w-4 h-4" />Shop Details</h2>

            <div className="space-y-2">
              <label className="text-sm font-medium">Shop Name *</label>
              <Input
                required
                className="bg-background"
                value={shopName}
                onChange={e => setShopName(e.target.value)}
                placeholder="My Awesome Store"
                data-testid="input-shop-name"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Shop Description</label>
              <Textarea
                className="bg-background min-h-[100px]"
                value={shopDescription}
                onChange={e => setShopDescription(e.target.value)}
                placeholder="Tell buyers about your shop, what you sell, your policies..."
                data-testid="input-shop-description"
              />
            </div>

            {/* Logo section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium flex items-center gap-2">
                  <Camera className="w-3.5 h-3.5" />Shop Logo
                </label>
                <div className="flex rounded-lg border border-border overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setLogoMode("upload")}
                    className={`px-3 py-1.5 flex items-center gap-1.5 transition-colors ${logoMode === "upload" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground"}`}
                    data-testid="button-logo-mode-upload"
                  >
                    <Upload className="w-3 h-3" /> Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoMode("url")}
                    className={`px-3 py-1.5 flex items-center gap-1.5 transition-colors ${logoMode === "url" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:text-foreground"}`}
                    data-testid="button-logo-mode-url"
                  >
                    <Link className="w-3 h-3" /> URL
                  </button>
                </div>
              </div>

              {logoMode === "upload" ? (
                <div className="space-y-3">
                  {/* Current logo preview + upload area */}
                  <div
                    className="relative flex flex-col items-center justify-center gap-3 border-2 border-dashed border-border rounded-xl p-6 cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors group"
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="logo-upload-area"
                  >
                    {logoUrl ? (
                      <div className="relative">
                        <img
                          src={logoUrl}
                          alt="Current logo"
                          className="w-24 h-24 rounded-xl object-cover border border-border"
                        />
                        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Camera className="w-6 h-6 text-white" />
                        </div>
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-secondary flex items-center justify-center">
                        <Upload className="w-6 h-6 text-muted-foreground" />
                      </div>
                    )}
                    <div className="text-center">
                      <p className="text-sm font-medium">
                        {uploading ? "Processing image…" : logoUrl ? "Click to change photo" : "Click to upload logo"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        JPG, PNG, GIF, WebP, SVG — any image format accepted
                      </p>
                      <p className="text-xs text-muted-foreground">Large images are automatically resized to 512×512</p>
                    </div>
                    {uploading && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-background/80">
                        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}
                  </div>

                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl("")}
                      className="flex items-center gap-1.5 text-xs text-destructive hover:text-destructive/80 transition-colors"
                      data-testid="button-remove-logo"
                    >
                      <X className="w-3.5 h-3.5" /> Remove logo
                    </button>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                    data-testid="input-logo-file"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <Input
                    className="bg-background"
                    value={logoUrl}
                    onChange={e => setLogoUrl(e.target.value)}
                    placeholder="https://example.com/logo.jpg"
                    data-testid="input-logo-url"
                  />
                  <p className="text-xs text-muted-foreground">Paste a direct link to your shop logo image.</p>
                  {logoUrl && (
                    <div className="flex items-center gap-3 mt-2">
                      <img
                        src={logoUrl}
                        alt="Logo preview"
                        className="w-12 h-12 rounded-lg object-cover border border-border"
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                      <button
                        type="button"
                        onClick={() => setLogoUrl("")}
                        className="text-xs text-destructive hover:text-destructive/80 transition-colors flex items-center gap-1"
                        data-testid="button-clear-logo-url"
                      >
                        <X className="w-3 h-3" /> Clear
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Appearance section */}
          <div className="glass-morphism rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold flex items-center gap-2"><Palette className="w-4 h-4" />Vendor Card Appearance</h2>
              <Button type="button" variant="ghost" size="sm" onClick={resetAppearance} data-testid="button-reset-appearance">
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />Reset to Default
              </Button>
            </div>

            {/* Card live preview */}
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold">Card Preview</p>
              <div className="flex items-center gap-3 p-4 bg-secondary/30 rounded-xl flex-wrap">
                <div
                  className={`flex items-center gap-2.5 px-3 py-2 ${!cardBgColor ? 'glass-morphism' : ''}`}
                  style={cardStyle}
                  data-testid="preview-vendor-card"
                >
                  <div className="relative shrink-0">
                    <div className="w-8 h-8 rounded-full bg-secondary/60 flex items-center justify-center overflow-hidden">
                      {logoUrl
                        ? <img src={logoUrl} className="w-full h-full object-cover" alt={shopName} />
                        : <Store className="w-4 h-4 opacity-60" />}
                    </div>
                  </div>
                  <span className="text-xs font-semibold whitespace-nowrap">{shopName || "Your Shop"}</span>
                </div>
                <p className="text-xs text-muted-foreground italic">← how it looks on the homepage</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Text Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={cardTextColor || "#e5e5e5"}
                    onChange={e => setCardTextColor(e.target.value)}
                    className="w-10 h-10 rounded-lg border border-border cursor-pointer bg-background p-0.5 shrink-0"
                    data-testid="input-card-text-color"
                  />
                  <Input
                    className="bg-background font-mono text-xs"
                    value={cardTextColor}
                    onChange={e => setCardTextColor(e.target.value)}
                    placeholder="default"
                    data-testid="input-card-text-color-hex"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Background Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={cardBgColor || "#1c1c1e"}
                    onChange={e => setCardBgColor(e.target.value)}
                    className="w-10 h-10 rounded-lg border border-border cursor-pointer bg-background p-0.5 shrink-0"
                    data-testid="input-card-bg-color"
                  />
                  <Input
                    className="bg-background font-mono text-xs"
                    value={cardBgColor}
                    onChange={e => setCardBgColor(e.target.value)}
                    placeholder="default (glass)"
                    data-testid="input-card-bg-color-hex"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Border Radius — <span className="text-primary font-bold">{cardBorderRadius}px</span></label>
              <input
                type="range"
                min={0}
                max={99}
                value={cardBorderRadius}
                onChange={e => setCardBorderRadius(Number(e.target.value))}
                className="w-full accent-primary"
                data-testid="input-card-border-radius"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>0px (square)</span>
                <span>99px (full pill)</span>
              </div>
            </div>

            {/* Modal appearance */}
            <div className="border-t border-border pt-6 space-y-4">
              <p className="text-sm font-semibold">Modal Appearance</p>

              {/* Modal live preview */}
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold">Modal Preview</p>
                <div
                  className="rounded-2xl p-5 space-y-4 border border-white/10"
                  style={{ background: modalBg }}
                  data-testid="preview-vendor-modal"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center overflow-hidden shrink-0">
                      {logoUrl
                        ? <img src={logoUrl} className="w-full h-full object-cover" alt={shopName} />
                        : <Store className="w-6 h-6 opacity-50" />}
                    </div>
                    <div>
                      <p className="font-display font-bold text-base text-white">{shopName || "Your Shop"}</p>
                      <Badge variant="outline" className="text-[10px] mt-1 border-white/20 text-white/70"><Zap className="w-2.5 h-2.5 mr-1" />Verified Vendor</Badge>
                    </div>
                  </div>
                  {shopDescription && <p className="text-xs text-white/60">{shopDescription}</p>}
                  <div className="grid grid-cols-3 gap-2">
                    {[["—", "Total Orders"], ["—", "Delivered"], ["—", "Avg Rating"]].map(([val, label]) => (
                      <div key={label} className="rounded-xl p-2.5 text-center border border-white/10" style={{ background: accentBg }}>
                        <p className="text-lg font-bold text-white">{val}</p>
                        <p className="text-[9px] text-white/50 uppercase tracking-widest mt-0.5">{label}</p>
                      </div>
                    ))}
                  </div>
                  <div className="h-8 rounded-lg bg-primary/80 flex items-center justify-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-white" />
                    <span className="text-xs font-semibold text-white">View All Products</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Modal Background</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={modalBgColor || "#1c1c1e"}
                      onChange={e => setModalBgColor(e.target.value)}
                      className="w-10 h-10 rounded-lg border border-border cursor-pointer bg-background p-0.5 shrink-0"
                      data-testid="input-modal-bg-color"
                    />
                    <Input
                      className="bg-background font-mono text-xs"
                      value={modalBgColor}
                      onChange={e => setModalBgColor(e.target.value)}
                      placeholder="default (card)"
                      data-testid="input-modal-bg-color-hex"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Stats Box Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={modalAccentColor || "#2a2a2e"}
                      onChange={e => setModalAccentColor(e.target.value)}
                      className="w-10 h-10 rounded-lg border border-border cursor-pointer bg-background p-0.5 shrink-0"
                      data-testid="input-modal-accent-color"
                    />
                    <Input
                      className="bg-background font-mono text-xs"
                      value={modalAccentColor}
                      onChange={e => setModalAccentColor(e.target.value)}
                      placeholder="default"
                      data-testid="input-modal-accent-color-hex"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <Button
            type="submit"
            className="w-full h-12"
            disabled={updateProfile.isPending || uploading}
            data-testid="button-save-profile"
          >
            {updateProfile.isPending ? "Saving..." : <><Save className="w-4 h-4 mr-2" />Save Changes</>}
          </Button>
        </form>
      </div>
    </VendorLayout>
  );
}
