import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";

export function Footer() {
  const { data: siteConfig } = useQuery({
    queryKey: ['/api/site-config'],
    queryFn: async () => {
      const res = await fetch('/api/site-config');
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const siteName = siteConfig?.siteName || "Cubesandseas";
  const logoSrc = siteConfig?.logoData
    ? `data:${siteConfig.logoMime};base64,${siteConfig.logoData}`
    : siteConfig?.logoUrl || null;

  return (
    <footer className="border-t border-border mt-auto bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-2">
            <Link href="/" className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-primary text-primary-foreground flex items-center justify-center font-display font-bold rounded-lg overflow-hidden shrink-0">
                {logoSrc ? (
                  <img src={logoSrc} className="w-full h-full object-cover" alt={siteName} />
                ) : (
                  <span>{siteName.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <span className="font-display font-bold text-xl">{siteName}</span>
            </Link>
            <p className="text-muted-foreground max-w-xs">
              {siteConfig?.siteTagline || "Premium monochrome aesthetics. Exclusive digital and physical goods curated for the modern minimalist."}
            </p>
          </div>
          <div>
            <h4 className="font-display font-semibold mb-4">Shop</h4>
            <ul className="space-y-2">
              <li><Link href="/shop" className="text-muted-foreground hover:text-primary transition-colors">All Products</Link></li>
              <li><Link href="/shop?category=featured" className="text-muted-foreground hover:text-primary transition-colors">Featured</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display font-semibold mb-4">Account</h4>
            <ul className="space-y-2">
              <li><Link href="/dashboard" className="text-muted-foreground hover:text-primary transition-colors">Dashboard</Link></li>
              <li><Link href="/cart" className="text-muted-foreground hover:text-primary transition-colors">Cart</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border mt-12 pt-8 flex flex-col md:flex-row justify-between items-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} {siteName}. {siteConfig?.footerCopyright || "All rights reserved."}</p>
          <div className="flex gap-4 mt-4 md:mt-0">
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
