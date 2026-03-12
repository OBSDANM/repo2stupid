import { Link } from "wouter";
import { formatPHP } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Store, ShoppingBag, Star } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { useToast } from "@/hooks/use-toast";

interface ProductCardProps {
  product: any;
  compact?: boolean;
  noBorder?: boolean;
  hideBadge?: boolean;
  featuredBadge?: boolean;
}

function stockColor(stock: number) {
  if (stock === 1) return 'text-red-400';
  if (stock <= 4) return 'text-orange-400';
  if (stock <= 9) return 'text-yellow-400';
  return 'text-emerald-400';
}

export function ProductCard({ product, compact = false, noBorder = false, hideBadge = false, featuredBadge = false }: ProductCardProps) {
  const { addItem } = useCart();
  const { toast } = useToast();

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock > 0) {
      addItem(product, 1);
      toast({
        title: "Added to cart",
        description: `${product.name} added to your cart.`,
      });
    }
  };

  const inStock = product.stock > 0;
  const stockCount = product.stock >= 100 ? '100+' : String(product.stock);
  const sc = inStock ? stockColor(product.stock) : null;

  return (
    <Link href={`/product/${product.slug}`} className="group block h-full">
      <div className={`bg-transparent overflow-hidden transition-all duration-500 h-full flex flex-col group ${noBorder ? 'border border-transparent' : 'border border-white/5 hover:border-primary/30 hover:shadow-[0_0_50px_rgba(170,170,170,0.05)]'} ${compact ? 'rounded-xl' : 'rounded-[1.5rem] md:rounded-[2.5rem]'}`}>

        {/* Image */}
        <div className={`aspect-square bg-secondary/10 relative overflow-hidden flex items-center justify-center ${compact ? 'm-1.5 rounded-lg' : 'm-2 md:m-3 rounded-[1rem] md:rounded-[2rem]'}`}>
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="text-muted-foreground/30 font-display font-medium text-xs md:text-xl uppercase tracking-widest flex items-center justify-center w-full h-full border border-dashed border-border/50 rounded-lg">
              <span className={compact ? 'text-[8px]' : 'text-xs md:text-lg'}>NO IMG</span>
            </div>
          )}
          {!inStock && (
            <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center">
              <span className={`font-display font-bold tracking-widest text-destructive text-center px-1 ${compact ? 'text-[8px]' : 'text-xs md:text-xl'}`}>OUT OF STOCK</span>
            </div>
          )}
          {inStock && (
            <button
              onClick={handleAdd}
              className={`md:hidden absolute bottom-1.5 right-1.5 rounded-lg bg-background/80 backdrop-blur-sm border border-white/10 flex items-center justify-center z-10 active:scale-95 transition-transform ${compact ? 'w-5 h-5' : 'w-7 h-7'}`}
              data-testid={`button-add-mobile-${product.id}`}
            >
              <ShoppingCart className={compact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
            </button>
          )}
          {/* Featured badge — top-left, solid gold */}
          {featuredBadge && (
            <div className="absolute top-2 left-2 z-10 flex items-center gap-1 px-2 py-0.5 rounded-lg"
              style={{ background: 'linear-gradient(135deg, #1a1200 0%, #2d2000 60%, #3a2800 100%)', border: '1px solid #a0700088', boxShadow: '0 0 10px #a0700044, inset 0 1px 0 #ffffff10' }}>
              <Star className="w-2.5 h-2.5 fill-yellow-400 text-yellow-400 shrink-0" />
              <span className="text-[10px] font-bold tracking-wide text-yellow-300" style={{ textShadow: '0 0 8px #fbbf2488' }}>FEATURED</span>
            </div>
          )}
          {/* Stock badge — top-right, FEATURED-style dark bg, color text only */}
          {!compact && inStock && !hideBadge && sc && (
            <div className="absolute top-2 right-2 z-10 px-1.5 sm:px-2 py-0.5 rounded-lg"
              style={{ background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.10)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}
              data-testid={`stock-${product.id}`}>
              <span className={`text-[9px] sm:text-[10px] font-bold tracking-wide leading-none ${sc}`}>{stockCount} left</span>
            </div>
          )}
        </div>

        {/* Info */}
        <div className={`flex-1 flex flex-col ${compact ? 'px-2 pb-2 pt-0.5' : 'px-3 pb-3 pt-1 md:px-4 md:pb-4 md:pt-2'}`}>

          {/* Vendor row */}
          {product.vendor && !compact && (
            <div className="flex items-center gap-1.5 mb-1.5" data-testid={`text-vendor-${product.id}`}>
              <div className="w-4 h-4 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                {product.vendor.logoUrl ? (
                  <img src={product.vendor.logoUrl} alt={product.vendor.shopName} className="w-full h-full object-cover" />
                ) : (
                  <Store className="w-2.5 h-2.5 text-primary/70" />
                )}
              </div>
              <span className="text-[11px] text-muted-foreground truncate leading-none">{product.vendor.shopName}</span>
            </div>
          )}

          <div className={`flex-1 ${compact ? 'mb-1' : 'mb-2'}`}>
            <h3 className={`font-display font-semibold text-foreground leading-tight line-clamp-2 group-hover:text-primary transition-colors ${compact ? 'text-[10px]' : 'text-sm md:text-base'}`}>
              {product.name}
            </h3>
            {!compact && product.description && (
              <p className="text-muted-foreground/70 text-[11px] md:text-sm line-clamp-1 sm:line-clamp-2 mt-0.5 leading-snug">
                {product.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between mt-auto gap-1">
            <div className="flex flex-col">
              <span className={`font-display font-bold text-primary leading-none ${compact ? 'text-[10px]' : 'text-sm md:text-lg'}`}>
                {formatPHP(product.price)}
              </span>
            </div>
            <Button
              onClick={handleAdd}
              disabled={!inStock}
              size="icon"
              variant="secondary"
              className={`hidden md:flex rounded-xl hover:bg-primary hover:text-primary-foreground transition-colors z-10 group/btn ${compact ? 'w-6 h-6' : 'w-9 h-9'}`}
              data-testid={`button-add-${product.id}`}
            >
              <ShoppingBag className={`${compact ? 'w-2.5 h-2.5' : 'w-4 h-4'} group-hover/btn:scale-110 transition-transform`} />
            </Button>
          </div>
        </div>
      </div>
    </Link>
  );
}
