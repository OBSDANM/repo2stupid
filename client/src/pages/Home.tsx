import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Layout } from "@/components/Layout";
import { useProducts } from "@/hooks/use-shop";
import { ProductCard } from "@/components/ProductCard";
import { Store, Star, Zap, ChevronLeft, ChevronRight, X, Users, Crown, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import useEmblaCarousel from "embla-carousel-react";
import type { VendorWithUser, HomeSection } from "@shared/schema";
import { FadeInViewport, FadeInStaggerViewport, FadeInItem, TiltCard } from "@/components/FadeIn";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} className={`w-3.5 h-3.5 ${i <= Math.round(rating) ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground'}`} />
      ))}
    </div>
  );
}

function useLocalNum(key: string, def: number) {
  const [val, setVal] = useState(() => {
    const s = localStorage.getItem(key);
    return s ? parseInt(s, 10) : def;
  });
  const set = (n: number) => { setVal(n); localStorage.setItem(key, String(n)); };
  return [val, set] as const;
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 640);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handler, { passive: true });
    return () => window.removeEventListener('resize', handler);
  }, []);
  return isMobile;
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function ColRowControl({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold hidden sm:inline">{label}</span>
      <span className="text-[9px] text-muted-foreground uppercase tracking-widest font-semibold sm:hidden">{label[0]}</span>
      <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}
        className="w-8 h-8 sm:w-6 sm:h-6 rounded flex items-center justify-center text-sm sm:text-xs border border-border hover:bg-secondary disabled:opacity-30 transition-colors touch-manipulation"
        data-testid={`button-${label.toLowerCase()}-dec`}>−</button>
      <span className="w-5 text-center text-xs font-bold tabular-nums">{value}</span>
      <button onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}
        className="w-8 h-8 sm:w-6 sm:h-6 rounded flex items-center justify-center text-sm sm:text-xs border border-border hover:bg-secondary disabled:opacity-30 transition-colors touch-manipulation"
        data-testid={`button-${label.toLowerCase()}-inc`}>+</button>
    </div>
  );
}

// ─── Vendor Modal ─────────────────────────────────────────────────────────────

function VendorModal({ vendor, onClose }: { vendor: VendorWithUser; onClose: () => void }) {
  const modalBg = (vendor as any).modalBgColor || undefined;
  const accentBg = (vendor as any).modalAccentColor || undefined;
  const { data: stats } = useQuery<{ successfulOrders: number; totalOrders: number; avgRating: number; reviewCount: number }>({
    queryKey: ['/api/vendors', vendor.id, 'stats'],
    queryFn: async () => {
      const res = await fetch(`/api/vendors/${vendor.id}/stats`);
      if (!res.ok) return { successfulOrders: 0, totalOrders: 0, avgRating: 0, reviewCount: 0 };
      return res.json();
    },
    staleTime: 60_000,
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="border-border max-w-md" style={modalBg ? { background: modalBg } : undefined}>
        <button onClick={onClose} className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        <div className="flex items-center gap-4 pt-2">
          <div className="w-16 h-16 rounded-2xl bg-secondary border border-border flex items-center justify-center overflow-hidden shrink-0">
            {vendor.logoUrl ? <img src={vendor.logoUrl} alt={vendor.shopName} className="w-full h-full object-cover" /> : <Store className="w-7 h-7 text-muted-foreground" />}
          </div>
          <div>
            <h2 className="font-display text-xl font-bold">{vendor.shopName}</h2>
            <Badge variant="outline" className="text-xs mt-1"><Zap className="w-3 h-3 mr-1" />Verified Vendor</Badge>
          </div>
        </div>
        {vendor.shopDescription && <p className="text-sm text-muted-foreground">{vendor.shopDescription}</p>}
        <div className="grid grid-cols-3 gap-3 mt-2">
          <div className="border border-border rounded-xl p-3 text-center" style={accentBg ? { background: accentBg } : { background: 'rgba(255,255,255,0.05)' }}>
            <p className="text-2xl font-display font-bold text-primary">{stats?.totalOrders ?? '—'}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">Total Orders</p>
          </div>
          <div className="border border-border rounded-xl p-3 text-center" style={accentBg ? { background: accentBg } : { background: 'rgba(255,255,255,0.05)' }}>
            <p className="text-2xl font-display font-bold text-green-400">{stats?.successfulOrders ?? '—'}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">Delivered</p>
          </div>
          <div className="border border-border rounded-xl p-3 text-center" style={accentBg ? { background: accentBg } : { background: 'rgba(255,255,255,0.05)' }}>
            <p className="text-2xl font-display font-bold text-yellow-400">{stats?.avgRating?.toFixed(1) ?? '—'}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">Avg Rating</p>
          </div>
        </div>
        {stats && stats.reviewCount > 0 && (
          <div className="flex items-center gap-2">
            <StarRating rating={stats.avgRating} />
            <span className="text-xs text-muted-foreground">from {stats.reviewCount} review{stats.reviewCount !== 1 ? 's' : ''}</span>
          </div>
        )}
        <Link href={`/shop?vendor=${vendor.id}`}>
          <Button className="w-full mt-1" onClick={onClose} data-testid={`button-view-vendor-${vendor.id}`}>
            <Package className="w-4 h-4 mr-2" /> View All Products
          </Button>
        </Link>
      </DialogContent>
    </Dialog>
  );
}

// ─── Section Renderers ────────────────────────────────────────────────────────

const FEATURED_GLOW_COLORS = ['#60a5fa', '#f472b6', '#34d399', '#a78bfa', '#fb923c', '#facc15'];

function FeaturedSection({ section, featured }: { section: HomeSection; featured: any[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: 'start' });

  useEffect(() => {
    if (!emblaApi || featured.length <= 1) return;
    const interval = setInterval(() => emblaApi.scrollNext(), section.speed || 4000);
    return () => clearInterval(interval);
  }, [emblaApi, featured.length, section.speed]);

  return (
    <section className="py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeInViewport className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Star className="w-5 h-5 text-yellow-400" />
            <h2 className="font-display text-2xl font-bold">{section.title}</h2>
            {featured.length > 0 && (
              <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-xs">
                {featured.length} Active
              </Badge>
            )}
          </div>
          {featured.length > 1 && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={() => emblaApi?.scrollPrev()} data-testid="button-featured-prev">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={() => emblaApi?.scrollNext()} data-testid="button-featured-next">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </FadeInViewport>

        <FadeInViewport delay={0.1}>
          {featured.length > 0 ? (
            <div className="overflow-hidden" ref={emblaRef} style={{ paddingTop: 28, paddingBottom: 28, marginTop: -28, marginBottom: -28 }}>
              <div className="flex gap-6">
                {featured.map((product: any, idx: number) => {
                  const glowColor = FEATURED_GLOW_COLORS[idx % FEATURED_GLOW_COLORS.length];
                  const isHovered = hovered === idx;
                  const cardStyle: React.CSSProperties = {
                    background: 'rgba(255,255,255,0.02)',
                    backdropFilter: 'blur(14px)',
                    WebkitBackdropFilter: 'blur(14px)',
                    border: isHovered ? `1px solid ${glowColor}88` : '1px solid rgba(255,255,255,0.08)',
                    boxShadow: isHovered ? `0 0 28px ${glowColor}30` : 'none',
                    borderRadius: '2rem',
                    overflow: 'hidden',
                    height: '100%',
                    position: 'relative',
                    transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
                  };
                  return (
                    <div
                      key={product.id}
                      className="flex-none w-full sm:w-1/2 lg:w-1/4"
                      data-testid={`card-featured-${product.id}`}
                      onMouseEnter={() => setHovered(idx)}
                      onMouseLeave={() => setHovered(null)}
                    >
                      <TiltCard inverted intensity={10} className="hidden md:block h-full">
                        <div style={cardStyle} className="group">
                          <ProductCard product={product} noBorder hideBadge featuredBadge />
                        </div>
                      </TiltCard>
                      <div style={cardStyle} className="md:hidden group">
                        <ProductCard product={product} noBorder hideBadge featuredBadge />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="glass-morphism rounded-[2rem] h-[220px] flex items-center justify-center text-muted-foreground text-sm">
                  Featured slot {i + 1}
                </div>
              ))}
            </div>
          )}
        </FadeInViewport>
      </div>
    </section>
  );
}

function VendorsSection({ section, vendors, onVendorClick }: { section: HomeSection; vendors: VendorWithUser[]; onVendorClick: (v: VendorWithUser) => void }) {
  if (vendors.length === 0) return null;
  return (
    <section className="py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeInViewport>
          <h2 className="text-xs text-muted-foreground uppercase tracking-widest font-semibold mb-4">{section.title}</h2>
        </FadeInViewport>
        <FadeInStaggerViewport className="flex flex-wrap gap-3">
          {vendors.map(vendor => {
            const isOnline = vendor.lastSeen && (Date.now() - new Date(vendor.lastSeen).getTime() < 5 * 60 * 1000);
            const v = vendor as any;
            const cardStyle: React.CSSProperties = {
              ...(v.cardBgColor ? { background: v.cardBgColor } : {}),
              ...(v.cardTextColor ? { color: v.cardTextColor } : {}),
              borderRadius: `${v.cardBorderRadius ?? 12}px`,
            };
            return (
              <FadeInItem key={vendor.id}>
                <button
                  className={`flex items-center gap-2.5 px-3 py-2 ${!v.cardBgColor ? 'glass-morphism' : ''} hover:opacity-90 transition-opacity cursor-pointer`}
                  style={cardStyle}
                  onClick={() => onVendorClick(vendor)}
                  data-testid={`badge-vendor-${vendor.id}`}
                >
                  <div className="relative shrink-0">
                    <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center overflow-hidden">
                      {vendor.logoUrl ? <img src={vendor.logoUrl} className="w-full h-full object-cover" alt={vendor.shopName} /> : <Store className="w-4 h-4 text-muted-foreground" />}
                    </div>
                    {isOnline && <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-background" />}
                  </div>
                  <span className="text-xs font-semibold whitespace-nowrap">{vendor.shopName}</span>
                </button>
              </FadeInItem>
            );
          })}
        </FadeInStaggerViewport>
      </div>
    </section>
  );
}

function MembersSection({ section, members }: { section: HomeSection; members: any[] }) {
  if (!members || members.length === 0) return null;
  return (
    <section className="py-6 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeInViewport>
          <h2 className="text-xs text-muted-foreground uppercase tracking-widest font-semibold mb-4 flex items-center gap-2">
            <Users className="w-3.5 h-3.5" /> {section.title}
          </h2>
        </FadeInViewport>
        <FadeInStaggerViewport className="flex flex-wrap gap-2">
          {members.map((member: any) => (
            <FadeInItem key={member.id}>
              <div
                className="flex items-center gap-2 px-3 py-1.5 glass-morphism rounded-full text-xs font-medium"
                data-testid={`badge-member-${member.id}`}
              >
                <div className="w-5 h-5 rounded-full bg-secondary flex items-center justify-center text-[10px] font-bold">
                  {member.username[0].toUpperCase()}
                </div>
                <span>{member.username}</span>
                {member.isVip && <Crown className="w-3 h-3 text-yellow-400" />}
              </div>
            </FadeInItem>
          ))}
        </FadeInStaggerViewport>
      </div>
    </section>
  );
}

function HomeSectionCarousel({
  section,
  allProducts,
  vendors,
  onVendorClick,
}: {
  section: HomeSection;
  allProducts: any[];
  vendors: VendorWithUser[];
  onVendorClick: (vendor: VendorWithUser) => void;
}) {
  const [desktopCols, setDesktopCols] = useLocalNum(`home-sec-cols-${section.id}`, section.cols);
  const [desktopRows, setDesktopRows] = useLocalNum(`home-sec-rows-${section.id}`, section.rows);
  const [mobileCols, setMobileCols] = useLocalNum(`home-sec-mcols-${section.id}`, section.mobileCols ?? 2);
  const [mobileRows, setMobileRows] = useLocalNum(`home-sec-mrows-${section.id}`, section.mobileRows ?? 2);
  const isMobile = useIsMobile();
  const cols = isMobile ? mobileCols : desktopCols;
  const rows = isMobile ? mobileRows : desktopRows;
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: 'start', dragFree: true });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const filteredProducts = section.type === 'vendor'
    ? allProducts.filter(p => p.vendorId === section.vendorId)
    : allProducts;

  const vendor = section.type === 'vendor'
    ? vendors.find(v => v.id === section.vendorId)
    : null;

  const [displayProducts, setDisplayProducts] = useState<any[]>(() =>
    section.randomizeInterval > 0 ? shuffleArray(filteredProducts) : filteredProducts
  );

  const filteredKey = filteredProducts.map((p: any) => p.id).join(',');
  useEffect(() => {
    setDisplayProducts(section.randomizeInterval > 0 ? shuffleArray(filteredProducts) : filteredProducts);
  }, [filteredKey, section.randomizeInterval]);

  useEffect(() => {
    if (!section.randomizeInterval || section.randomizeInterval <= 0) return;
    const ms = section.randomizeInterval * 60 * 1000;
    const t = setInterval(() => setDisplayProducts(prev => shuffleArray([...prev])), ms);
    return () => clearInterval(t);
  }, [section.randomizeInterval]);

  const [isPaused, setIsPaused] = useState(false);
  const prevLengthRef = useRef(filteredProducts.length);

  useEffect(() => {
    if (!emblaApi) return;
    const onDown = () => setIsPaused(true);
    const onUp = () => setIsPaused(false);
    emblaApi.on('pointerDown', onDown);
    emblaApi.on('pointerUp', onUp);
    emblaApi.on('settle', onUp);
    return () => {
      emblaApi.off('pointerDown', onDown);
      emblaApi.off('pointerUp', onUp);
      emblaApi.off('settle', onUp);
    };
  }, [emblaApi]);

  useEffect(() => {
    if (section.scrollMode !== 'auto' || !emblaApi || filteredProducts.length < 2 || isPaused) return;
    const t = setInterval(() => emblaApi.scrollNext(), section.speed);
    return () => clearInterval(t);
  }, [emblaApi, section.speed, section.scrollMode, filteredProducts.length, isPaused]);

  useEffect(() => {
    if (section.scrollMode !== 'on_new' || !emblaApi) return;
    if (filteredProducts.length > prevLengthRef.current) {
      emblaApi.scrollNext();
    }
    prevLengthRef.current = filteredProducts.length;
  }, [filteredKey, section.scrollMode, emblaApi]);

  if (filteredProducts.length === 0) return null;

  const minItems = (cols + 2) * rows;
  let base = [...displayProducts];
  while (base.length < minItems) base = [...base, ...displayProducts];
  const groups: any[][] = [];
  for (let i = 0; i < base.length; i += rows) {
    const g: any[] = [];
    for (let r = 0; r < rows; r++) g.push(base[(i + r) % base.length]);
    groups.push(g);
  }
  const colWidth = `calc(100% / ${cols + 0.5} - 8px)`;

  return (
    <section className="py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeInViewport className="mb-5">
          {/* Title row */}
          <div className="flex items-center gap-3 mb-2">
            {vendor ? (
              <button
                className="flex items-center gap-2 group min-w-0"
                onClick={() => onVendorClick(vendor)}
                data-testid={`button-section-vendor-${section.id}`}
              >
                {vendor.logoUrl && (
                  <div className="w-7 h-7 rounded-full overflow-hidden border border-border shrink-0">
                    <img src={vendor.logoUrl} className="w-full h-full object-cover" alt={vendor.shopName} />
                  </div>
                )}
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight group-hover:text-primary transition-colors truncate">
                  {section.title}
                </h2>
                <Badge variant="outline" className="text-xs hidden sm:flex shrink-0">
                  <Store className="w-3 h-3 mr-1" /> {vendor.shopName}
                </Badge>
              </button>
            ) : (
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">{section.title}</h2>
            )}
            <div className="h-px flex-1 bg-border opacity-30" />
            <span className="text-muted-foreground text-xs shrink-0">{filteredProducts.length} items</span>
          </div>
          {/* Desktop col/row controls */}
          {!section.hideControls && !isMobile && (
            <div className="flex items-center gap-2 sm:gap-3">
              <ColRowControl label="Cols" value={desktopCols} min={1} max={9} onChange={setDesktopCols} />
              <div className="w-px h-4 bg-border" />
              <ColRowControl label="Rows" value={desktopRows} min={1} max={4} onChange={setDesktopRows} />
              {(desktopCols !== section.cols || desktopRows !== section.rows) && (
                <>
                  <div className="w-px h-4 bg-border" />
                  <button
                    onClick={() => { setDesktopCols(section.cols); setDesktopRows(section.rows); }}
                    className="text-[10px] text-muted-foreground hover:text-foreground border border-border rounded px-2 py-1 transition-colors touch-manipulation"
                  >Reset</button>
                </>
              )}
            </div>
          )}
          {/* Mobile col/row controls */}
          {!section.hideControlsMobile && isMobile && (
            <div className="flex items-center gap-2">
              <ColRowControl label="Cols" value={mobileCols} min={1} max={4} onChange={setMobileCols} />
              <div className="w-px h-4 bg-border" />
              <ColRowControl label="Rows" value={mobileRows} min={1} max={4} onChange={setMobileRows} />
              {(mobileCols !== (section.mobileCols ?? 2) || mobileRows !== (section.mobileRows ?? 2)) && (
                <>
                  <div className="w-px h-4 bg-border" />
                  <button
                    onClick={() => { setMobileCols(section.mobileCols ?? 2); setMobileRows(section.mobileRows ?? 2); }}
                    className="text-[10px] text-muted-foreground hover:text-foreground border border-border rounded px-2 py-1 transition-colors touch-manipulation"
                  >Reset</button>
                </>
              )}
            </div>
          )}
        </FadeInViewport>

        <FadeInViewport delay={0.1}>
          <div className="overflow-hidden" ref={emblaRef}>
            <div className="flex gap-2">
              {groups.map((group, idx) => {
                const glowColor = FEATURED_GLOW_COLORS[idx % FEATURED_GLOW_COLORS.length];
                return (
                  <div key={idx} className="flex-none flex flex-col gap-2" style={{ width: colWidth }}>
                    {group.map((product: any, row: number) => {
                      const cardKey = `${section.id}-${idx}-${row}`;
                      const isHovered = section.tileGlow && hoveredId === cardKey;
                      return (
                        <Link key={`${product.id}-${idx}-${row}`} href={`/product/${product.slug}`}>
                          <div
                            className="rounded-xl overflow-hidden cursor-pointer flex flex-col group"
                            style={{
                              background: 'rgba(255,255,255,0.02)',
                              backdropFilter: 'blur(10px)',
                              WebkitBackdropFilter: 'blur(10px)',
                              border: isHovered ? `1px solid ${glowColor}88` : '1px solid rgba(255,255,255,0.08)',
                              boxShadow: isHovered ? `0 0 20px ${glowColor}28` : 'none',
                              transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
                            }}
                            onMouseEnter={() => section.tileGlow && setHoveredId(cardKey)}
                            onMouseLeave={() => section.tileGlow && setHoveredId(null)}
                          >
                            <div className="aspect-square w-full overflow-hidden bg-secondary/30 relative flex-none">
                              {product.imageUrl ? (
                                <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <Package className="w-6 h-6 text-muted-foreground/40" />
                                </div>
                              )}
                              {product.stock === 0 && (
                                <div className="absolute inset-0 bg-background/70 backdrop-blur-[2px] flex items-center justify-center">
                                  <span className="text-[8px] font-bold tracking-widest text-destructive uppercase">Sold Out</span>
                                </div>
                              )}
                            </div>
                            <div className="p-1.5 sm:p-2 flex flex-col flex-1">
                              <p className="text-[10px] sm:text-[11px] font-semibold leading-tight truncate">{product.name}</p>
                              <p className="text-[8px] sm:text-[9px] text-muted-foreground/60 truncate leading-tight hidden sm:block mt-0.5 flex-1">
                                {product.description || '\u00A0'}
                              </p>
                              <div className="flex items-center justify-between mt-auto pt-0.5 gap-1">
                                <p className="text-[9px] sm:text-[10px] text-primary font-bold shrink-0">₱{(product.price / 100).toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
                                {product.vendor && (
                                  <div className="flex items-center gap-1 min-w-0">
                                    <div className="w-3 h-3 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                                      {product.vendor.logoUrl ? (
                                        <img src={product.vendor.logoUrl} alt={product.vendor.shopName} className="w-full h-full object-cover" />
                                      ) : <Store className="w-2 h-2 text-primary/60" />}
                                    </div>
                                    <span className="text-[7px] sm:text-[8px] text-muted-foreground/60 truncate leading-none">{product.vendor.shopName}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </FadeInViewport>
      </div>
    </section>
  );
}

function HomeSectionRenderer({
  section,
  allProducts,
  vendors,
  featured,
  members,
  onVendorClick,
}: {
  section: HomeSection;
  allProducts: any[];
  vendors: VendorWithUser[];
  featured: any[];
  members: any[];
  onVendorClick: (v: VendorWithUser) => void;
}) {
  switch (section.type) {
    case 'featured':
      return <FeaturedSection section={section} featured={featured} />;
    case 'vendors':
      return <VendorsSection section={section} vendors={vendors} onVendorClick={onVendorClick} />;
    case 'members':
      return <MembersSection section={section} members={members} />;
    default:
      return (
        <HomeSectionCarousel
          section={section}
          allProducts={allProducts}
          vendors={vendors}
          onVendorClick={onVendorClick}
        />
      );
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Home() {
  const [selectedVendor, setSelectedVendor] = useState<VendorWithUser | null>(null);
  const { data: products } = useProducts({ refetchInterval: 20_000 });
  const { data: vendors } = useQuery<VendorWithUser[]>({ queryKey: ['/api/vendors'], refetchInterval: 30_000 });
  const { data: members } = useQuery<any[]>({
    queryKey: ['/api/members'],
    queryFn: async () => {
      const res = await fetch('/api/members');
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 30_000,
  });
  const { data: featuredProducts } = useQuery<any[]>({
    queryKey: ['/api/featured'],
    queryFn: async () => {
      const res = await fetch('/api/featured');
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 20_000,
  });

  const { data: homeSections = [] } = useQuery<HomeSection[]>({
    queryKey: ['/api/home-sections'],
    queryFn: async () => {
      const res = await fetch('/api/home-sections');
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 30_000,
  });

  const allProducts = products?.filter(p => p.isActive) || [];
  const activeVendors = vendors?.filter(v => v.isActive) || [];
  const activeFeatured = featuredProducts || [];
  const activeMembers = members || [];

  return (
    <Layout>
      {homeSections.map(section => (
        <HomeSectionRenderer
          key={section.id}
          section={section}
          allProducts={allProducts}
          vendors={activeVendors}
          featured={activeFeatured}
          members={activeMembers}
          onVendorClick={setSelectedVendor}
        />
      ))}

      {selectedVendor && <VendorModal vendor={selectedVendor} onClose={() => setSelectedVendor(null)} />}
    </Layout>
  );
}
