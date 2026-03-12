import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/Layout";
import { useProducts, useCategories } from "@/hooks/use-shop";
import { ProductCard } from "@/components/ProductCard";
import { Input } from "@/components/ui/input";
import { Search, Store, SlidersHorizontal, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import type { VendorWithUser } from "@shared/schema";
import { FadeIn, FadeInStaggerViewport, FadeInItem } from "@/components/FadeIn";

const MOBILE_GRID: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
};

const DESKTOP_GRID: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
  5: "sm:grid-cols-5",
  6: "sm:grid-cols-6",
};

function ColRowControl({
  label, value, min, max, onChange, id,
}: {
  label: string; value: number; min: number; max: number; onChange: (n: number) => void; id?: string;
}) {
  const key = id ?? label.toLowerCase();
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold whitespace-nowrap">{label}</span>
      <button
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className="w-6 h-6 sm:w-5 sm:h-5 rounded flex items-center justify-center text-sm sm:text-xs border border-border hover:bg-secondary disabled:opacity-30 transition-colors"
        data-testid={`button-shop-${key}-dec`}
      >−</button>
      <span className="w-5 text-center text-xs font-bold tabular-nums">{value}</span>
      <button
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className="w-6 h-6 sm:w-5 sm:h-5 rounded flex items-center justify-center text-sm sm:text-xs border border-border hover:bg-secondary disabled:opacity-30 transition-colors"
        data-testid={`button-shop-${key}-inc`}
      >+</button>
    </div>
  );
}

export default function Shop() {
  const { data: products, isLoading: isLoadingProducts } = useProducts();
  const { data: categories, isLoading: isLoadingCategories } = useCategories();
  const { data: vendors } = useQuery<VendorWithUser[]>({ queryKey: ['/api/vendors'] });
  const [location] = useLocation();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedVendor, setSelectedVendor] = useState<number | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [desktopCols, setDesktopCols] = useState<number>(() => {
    try { return Number(localStorage.getItem("shop-desktop-cols")) || 4; } catch { return 4; }
  });
  const [mobileCols, setMobileCols] = useState<number>(() => {
    try { return Number(localStorage.getItem("shop-mobile-cols")) || 2; } catch { return 2; }
  });
  const [shopRows, setShopRows] = useState<number>(() => {
    try { return Number(localStorage.getItem("shop-rows")) || 4; } catch { return 4; }
  });

  const setDesktopColsPersist = (n: number) => {
    setDesktopCols(n);
    try { localStorage.setItem("shop-desktop-cols", String(n)); } catch {}
  };
  const setMobileColsPersist = (n: number) => {
    setMobileCols(n);
    try { localStorage.setItem("shop-mobile-cols", String(n)); } catch {}
  };
  const setShopRowsPersist = (n: number) => {
    setShopRows(n);
    try { localStorage.setItem("shop-rows", String(n)); } catch {}
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('vendor');
    if (!v) return;
    const numId = Number(v);
    if (!isNaN(numId) && numId > 0) {
      setSelectedVendor(numId);
    } else if (vendors) {
      const name = decodeURIComponent(v).toLowerCase();
      const match = vendors.find(ven => ven.shopName.toLowerCase() === name);
      if (match) setSelectedVendor(match.id);
    }
  }, [location, vendors]);

  const activeVendors = vendors?.filter(v => v.isActive) || [];

  const filteredProducts = products?.filter(p => {
    if (!p.isActive) return false;
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
                          p.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === null || p.categoryId === selectedCategory;
    const matchesVendor = selectedVendor === null || p.vendorId === selectedVendor;
    return matchesSearch && matchesCategory && matchesVendor;
  }) || [];

  const hasActiveFilter = selectedCategory !== null || selectedVendor !== null;
  const maxVisible = shopRows * Math.max(desktopCols, mobileCols);
  const visibleProducts = filteredProducts.slice(0, maxVisible);

  const clearFilters = () => {
    setSelectedCategory(null);
    setSelectedVendor(null);
  };

  const mobileGridClass = MOBILE_GRID[mobileCols] || "grid-cols-2";
  const desktopGridClass = DESKTOP_GRID[desktopCols] || "sm:grid-cols-4";
  const gridClass = `grid ${mobileGridClass} ${desktopGridClass} gap-3 md:gap-5`;

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-20">

        {/* ── Header ── */}
        <FadeIn>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-6 md:mb-10">
            <div>
              <h1 className="font-display text-3xl md:text-5xl font-bold tracking-tight mb-1 md:mb-3">The Collection</h1>
              <p className="text-muted-foreground text-sm md:text-lg max-w-xl hidden md:block">
                Browse our complete catalog of minimalist essentials.
              </p>
            </div>
            <div className="flex gap-2 w-full md:w-96">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Search products..."
                  className="pl-9 h-10 md:h-11 rounded-xl bg-card border-border text-sm"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  data-testid="input-search"
                />
              </div>
              <button
                className="md:hidden flex items-center gap-1.5 shrink-0 px-3 h-10 rounded-xl bg-card border border-border text-sm font-medium relative"
                onClick={() => setMobileFiltersOpen(v => !v)}
                data-testid="button-mobile-filter"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Filter</span>
                {hasActiveFilter && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full" />
                )}
              </button>
            </div>
          </div>
        </FadeIn>

        {/* ── Mobile Filter Drawer ── */}
        {mobileFiltersOpen && (
          <FadeIn duration={0.2}>
            <div className="md:hidden mb-5 p-4 bg-card border border-border rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">Filters</span>
                <div className="flex items-center gap-2">
                  {hasActiveFilter && (
                    <button onClick={clearFilters} className="text-xs text-muted-foreground underline flex items-center gap-1">
                      <X className="w-3 h-3" /> Clear all
                    </button>
                  )}
                  <button onClick={() => setMobileFiltersOpen(false)} className="text-muted-foreground hover:text-foreground">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Mobile grid controls inside drawer */}
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold mb-3">Grid Layout</p>
                <div className="flex items-center gap-4 flex-wrap">
                  <ColRowControl label="Columns" value={mobileCols} min={1} max={3} onChange={setMobileColsPersist} id="mobile-cols" />
                  <div className="w-px h-4 bg-border" />
                  <ColRowControl label="Rows" value={shopRows} min={1} max={10} onChange={setShopRowsPersist} id="mobile-rows" />
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold mb-2">Category</p>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={selectedCategory === null ? "default" : "outline"} className="cursor-pointer text-xs py-1 px-3" onClick={() => setSelectedCategory(null)}>All</Badge>
                  {categories?.map(cat => (
                    <Badge key={cat.id} variant={selectedCategory === cat.id ? "default" : "outline"} className="cursor-pointer text-xs py-1 px-3" onClick={() => setSelectedCategory(cat.id)}>{cat.name}</Badge>
                  ))}
                </div>
              </div>
              {activeVendors.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold mb-2">Vendor</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setSelectedVendor(null)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${selectedVendor === null ? 'bg-primary text-primary-foreground border-primary' : 'glass-morphism border-border/50 hover:border-primary/40'}`}
                    >All Vendors</button>
                    {activeVendors.map(v => {
                      const isOnline = v.lastSeen && (Date.now() - new Date(v.lastSeen).getTime() < 5 * 60 * 1000);
                      return (
                        <button
                          key={v.id}
                          onClick={() => setSelectedVendor(v.id)}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${selectedVendor === v.id ? 'bg-primary text-primary-foreground border-primary' : 'glass-morphism border-border/50 hover:border-primary/40'}`}
                        >
                          <div className="relative shrink-0">
                            <div className="w-4 h-4 rounded-full bg-secondary flex items-center justify-center overflow-hidden">
                              {v.logoUrl ? <img src={v.logoUrl} className="w-full h-full object-cover" alt={v.shopName} /> : <Store className="w-2.5 h-2.5 text-muted-foreground" />}
                            </div>
                            {isOnline && <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-green-500 border border-background" />}
                          </div>
                          {v.shopName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </FadeIn>
        )}

        <div className="flex flex-col md:flex-row gap-8">

          {/* ── Desktop Sidebar ── */}
          <FadeIn delay={0.1} className="hidden md:block w-60 shrink-0">
            <div className="sticky top-28 space-y-8">
              <div>
                <h3 className="font-display font-semibold text-base mb-3">Categories</h3>
                {isLoadingCategories ? (
                  <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-8 bg-secondary rounded animate-pulse" />)}</div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <Badge variant={selectedCategory === null ? "default" : "outline"} className="cursor-pointer text-sm py-1.5 px-4 justify-start" onClick={() => setSelectedCategory(null)} data-testid="filter-category-all">All Items</Badge>
                    {categories?.map(cat => (
                      <Badge key={cat.id} variant={selectedCategory === cat.id ? "default" : "outline"} className="cursor-pointer text-sm py-1.5 px-4 justify-start hover:bg-secondary" onClick={() => setSelectedCategory(cat.id)} data-testid={`filter-category-${cat.id}`}>{cat.name}</Badge>
                    ))}
                  </div>
                )}
              </div>

              {activeVendors.length > 0 && (
                <div>
                  <h3 className="font-display font-semibold text-base mb-3">Vendors</h3>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setSelectedVendor(null)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${selectedVendor === null ? 'bg-primary text-primary-foreground border-primary' : 'glass-morphism border-border/50 hover:border-primary/40'}`}
                      data-testid="filter-vendor-all"
                    >All</button>
                    {activeVendors.map(v => {
                      const isOnline = v.lastSeen && (Date.now() - new Date(v.lastSeen).getTime() < 5 * 60 * 1000);
                      return (
                        <button
                          key={v.id}
                          onClick={() => setSelectedVendor(v.id)}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${selectedVendor === v.id ? 'bg-primary text-primary-foreground border-primary' : 'glass-morphism border-border/50 hover:border-primary/40'}`}
                          data-testid={`filter-vendor-${v.id}`}
                        >
                          <div className="relative shrink-0">
                            <div className="w-4 h-4 rounded-full bg-secondary flex items-center justify-center overflow-hidden">
                              {v.logoUrl ? <img src={v.logoUrl} className="w-full h-full object-cover" alt={v.shopName} /> : <Store className="w-2.5 h-2.5 text-muted-foreground" />}
                            </div>
                            {isOnline && <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-green-500 border border-background" />}
                          </div>
                          <span className="max-w-[80px] truncate">{v.shopName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </FadeIn>

          {/* ── Product Area ── */}
          <div className="flex-1 min-w-0">

            {/* ── Grid Controls toolbar ── */}
            <FadeIn delay={0.05}>
              <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  {selectedVendor && (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs text-muted-foreground shrink-0">Vendor:</span>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs truncate max-w-[100px]">
                        {activeVendors.find(v => v.id === selectedVendor)?.shopName}
                      </Badge>
                      <button onClick={() => setSelectedVendor(null)} className="text-xs text-muted-foreground hover:text-foreground underline shrink-0">Clear</button>
                    </div>
                  )}
                  {!isLoadingProducts && (
                    <span className="text-xs text-muted-foreground">
                      {filteredProducts.length > maxVisible
                        ? `${visibleProducts.length} of ${filteredProducts.length} products`
                        : `${filteredProducts.length} product${filteredProducts.length !== 1 ? 's' : ''}`}
                    </span>
                  )}
                </div>

                {/* Desktop cols + rows controls */}
                <div className="hidden md:flex items-center gap-3 shrink-0">
                  <ColRowControl label="Cols" value={desktopCols} min={1} max={6} onChange={setDesktopColsPersist} id="desktop-cols" />
                  <div className="w-px h-4 bg-border" />
                  <ColRowControl label="Rows" value={shopRows} min={1} max={10} onChange={setShopRowsPersist} id="rows" />
                </div>

                {/* Mobile: compact inline cols+rows (always visible on mobile, not in drawer) */}
                <div className="md:hidden flex items-center gap-2.5 shrink-0">
                  <ColRowControl label="Cols" value={mobileCols} min={1} max={3} onChange={setMobileColsPersist} id="mobile-cols-toolbar" />
                  <div className="w-px h-4 bg-border" />
                  <ColRowControl label="Rows" value={shopRows} min={1} max={10} onChange={setShopRowsPersist} id="rows-mobile" />
                </div>
              </div>
            </FadeIn>

            {isLoadingProducts ? (
              <div className={gridClass}>
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="h-56 md:h-80 rounded-2xl bg-secondary animate-pulse" />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-16 md:py-20 text-center border border-dashed border-border rounded-2xl">
                <h3 className="text-lg md:text-xl font-display font-semibold mb-2">No products found</h3>
                <p className="text-muted-foreground text-sm">Try adjusting your filters or search term.</p>
                {hasActiveFilter && (
                  <button onClick={clearFilters} className="mt-4 text-sm text-primary underline">Clear filters</button>
                )}
              </div>
            ) : (
              <>
                <FadeInStaggerViewport
                  key={`grid-${selectedCategory ?? 'all'}-${selectedVendor ?? 'all'}-${shopRows}-${mobileCols}-${desktopCols}`}
                  className={gridClass}
                >
                  {visibleProducts.map(product => (
                    <FadeInItem key={product.id}>
                      <ProductCard product={product} compact={desktopCols >= 4} />
                    </FadeInItem>
                  ))}
                </FadeInStaggerViewport>
                {filteredProducts.length > maxVisible && (
                  <div className="mt-8 text-center">
                    <button
                      onClick={() => setShopRowsPersist(shopRows + 2)}
                      className="px-6 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-secondary transition-colors"
                      data-testid="button-show-more"
                    >
                      Show more · {filteredProducts.length - maxVisible} remaining
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
