import { Link, useLocation } from "wouter";
import { ShoppingCart, User as UserIcon, LogOut, Package, Wallet, Store, Crown } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { formatPHP } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";

export function Navbar() {
  const { user, logout } = useAuth();
  const { items } = useCart();
  const [, setLocation] = useLocation();

  const cartCount = items.reduce((acc, item) => acc + item.quantity, 0);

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
  const collectionLabel = siteConfig?.collectionLabel || "The Collection";
  const logoSrc = siteConfig?.logoData
    ? `data:${siteConfig.logoMime};base64,${siteConfig.logoData}`
    : siteConfig?.logoUrl || null;

  return (
    <nav className="sticky top-0 z-50 w-full glass-morphism border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">

          <div className="flex items-center gap-12">
            <Link href="/" className="flex items-center gap-4 group">
              <div className="w-12 h-12 bg-primary text-background flex items-center justify-center font-display font-black text-2xl rounded-2xl group-hover:scale-105 transition-all shadow-xl shadow-primary/20 overflow-hidden shrink-0">
                {logoSrc ? (
                  <img src={logoSrc} className="w-full h-full object-cover" alt={siteName} />
                ) : (
                  <span>{siteName.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <span className="font-display font-black text-3xl tracking-tighter hidden sm:block uppercase">
                {siteName.length > 12 ? (
                  siteName
                ) : (
                  <>
                    {siteName.slice(0, Math.floor(siteName.length / 2))}
                    <span className="text-primary">{siteName.slice(Math.floor(siteName.length / 2))}</span>
                  </>
                )}
              </span>
            </Link>

            <div className="flex gap-6 items-center">
              <Link href="/shop" className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground hover:text-primary transition-all whitespace-nowrap" data-testid="link-collection">
                {collectionLabel}
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            {user && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-secondary rounded-full border border-border/50">
                <Wallet className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold">{formatPHP(user.walletBalance)}</span>
                {user.isVip && (
                  <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-[10px] px-1.5 py-0">
                    <Crown className="w-2.5 h-2.5 mr-1" />VIP
                  </Badge>
                )}
              </div>
            )}

            <Link href="/cart" className="relative p-2 text-muted-foreground hover:text-foreground transition-colors" data-testid="link-cart">
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-0 right-0 w-4 h-4 bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center rounded-full transform translate-x-1 -translate-y-1">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full hover:bg-secondary" data-testid="button-user-menu">
                    <UserIcon className="w-5 h-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{user.username}</span>
                        {user.isVip && <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-[10px] px-1.5 py-0"><Crown className="w-2.5 h-2.5 mr-0.5" />VIP</Badge>}
                      </div>
                      <span className="text-xs text-muted-foreground">{formatPHP(user.walletBalance)}</span>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setLocation("/dashboard")} className="cursor-pointer" data-testid="link-dashboard">
                    <Package className="w-4 h-4 mr-2" />My Dashboard
                  </DropdownMenuItem>
                  {user.role === 'user' && (
                    <>
                      <DropdownMenuItem onClick={() => setLocation("/profile")} className="cursor-pointer" data-testid="link-profile">
                        <UserIcon className="w-4 h-4 mr-2" />My Profile
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setLocation("/become-vendor")} className="cursor-pointer" data-testid="link-become-vendor">
                        <Store className="w-4 h-4 mr-2" />Become a Vendor
                      </DropdownMenuItem>
                    </>
                  )}
                  {user.role === 'exchanger' && (
                    <DropdownMenuItem onClick={() => setLocation("/exchanger")} className="cursor-pointer" data-testid="link-exchanger">
                      <Wallet className="w-4 h-4 mr-2" />Exchanger Panel
                    </DropdownMenuItem>
                  )}
                  {(user.role === 'vendor' || user.role === 'admin') && (
                    <DropdownMenuItem onClick={() => setLocation("/vendor")} className="cursor-pointer" data-testid="link-vendor">
                      <Store className="w-4 h-4 mr-2" />Vendor Panel
                    </DropdownMenuItem>
                  )}
                  {user.role === 'admin' && (
                    <DropdownMenuItem onClick={() => setLocation("/admin")} className="cursor-pointer" data-testid="link-admin">
                      <UserIcon className="w-4 h-4 mr-2" />Admin Panel
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => logout()} className="cursor-pointer text-destructive focus:text-destructive" data-testid="button-logout">
                    <LogOut className="w-4 h-4 mr-2" />Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link href="/login">
                <Button variant="outline" className="border-border hover:bg-secondary transition-all" data-testid="button-signin">Sign In</Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
