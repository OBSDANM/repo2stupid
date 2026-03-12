import { useParams, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { Store, Package, Star, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatPHP } from "@/lib/utils";

export default function VendorPublicProfile() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ['/api/vendor-public', id],
    queryFn: async () => {
      const res = await fetch(`/api/vendors/${id}/profile`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!id,
  });

  const vendor = data?.vendor;
  const products = data?.products;

  if (isLoading) return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-7xl mx-auto px-6 py-12 text-center text-muted-foreground">Loading shop...</div>
    </div>
  );

  if (!vendor) return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-7xl mx-auto px-6 py-12 text-center">
        <Store className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
        <h1 className="text-xl font-semibold">Shop not found</h1>
        <p className="text-muted-foreground mt-2">This vendor may no longer be active.</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        {/* Shop header */}
        <div className="glass-morphism rounded-2xl p-8 flex items-start gap-6">
          <div className="w-24 h-24 rounded-2xl bg-secondary border border-border overflow-hidden shrink-0 flex items-center justify-center">
            {vendor.logoUrl ? (
              <img src={vendor.logoUrl} className="w-full h-full object-cover" alt={vendor.shopName} />
            ) : (
              <Store className="w-10 h-10 text-muted-foreground" />
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <h1 className="text-3xl font-display font-bold">{vendor.shopName}</h1>
                {vendor.user && (
                  <p className="text-muted-foreground text-sm mt-1">by @{vendor.user.username}</p>
                )}
              </div>
              {vendor.user?.isVip && (
                <Badge className="bg-gradient-to-r from-yellow-500/20 to-yellow-600/20 text-yellow-400 border-yellow-500/30">
                  <Star className="w-3 h-3 mr-1" />VIP Vendor
                </Badge>
              )}
            </div>
            {vendor.shopDescription && (
              <p className="mt-3 text-muted-foreground max-w-2xl">{vendor.shopDescription}</p>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Member since {new Date(vendor.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long' })}
            </p>
          </div>
        </div>

        {/* Products */}
        <div>
          <h2 className="text-xl font-display font-bold mb-4 flex items-center gap-2">
            <Package className="w-5 h-5 text-primary" />
            Products
            {Array.isArray(products) && <span className="text-sm text-muted-foreground font-normal">({products.length})</span>}
          </h2>
          {!Array.isArray(products) || products.length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-12 text-center text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <p>This shop has no active products yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {products.map((product: any) => (
                <Link key={product.id} href={`/products/${product.slug}`}>
                  <div className="bg-card border border-border rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-lg transition-all group cursor-pointer" data-testid={`card-product-${product.id}`}>
                    <div className="aspect-square bg-secondary overflow-hidden">
                      {product.imageUrl ? (
                        <img src={product.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" alt={product.name} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="w-10 h-10 text-muted-foreground/30" />
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="font-medium text-sm truncate">{product.name}</p>
                      <p className="text-primary font-bold text-sm mt-1">{formatPHP(product.price)}</p>
                      {product.category && (
                        <p className="text-xs text-muted-foreground mt-1">{product.category.name}</p>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
