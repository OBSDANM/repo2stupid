import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { LayoutDashboard, Package, ShoppingCart, LogOut, ArrowLeft, AlertTriangle, MessageSquare, Star, Banknote, Settings, Menu, X, Receipt, Bell, BellOff } from "lucide-react";
import { useVendorNotifications } from "@/hooks/use-notifications";

function NavBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="ml-auto min-w-[20px] h-5 px-1.5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function VendorLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const { counts, markSeen, rawCounts, muted, toggleMute } = useVendorNotifications();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const saved = sessionStorage.getItem(`scroll-vendor-${location}`);
    el.scrollTop = saved ? parseInt(saved, 10) : 0;
  }, [location]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => sessionStorage.setItem(`scroll-vendor-${location}`, String(el.scrollTop));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [location]);

  const PAGE_TOPICS: Record<string, string> = {
    '/vendor/orders': 'orders',
    '/vendor/disputes': 'disputes',
    '/vendor/chat': 'chat',
  };

  useEffect(() => {
    const topic = PAGE_TOPICS[location];
    if (topic && rawCounts) markSeen(topic);
  }, [location, rawCounts]);

  useEffect(() => {
    const ping = () => fetch('/api/vendor/ping', { method: 'POST', credentials: 'include' }).catch(() => {});
    ping();
    const interval = setInterval(ping, 30000);
    return () => clearInterval(interval);
  }, []);

  if (!user || (user.role !== 'vendor' && user.role !== 'admin')) {
    return <div className="p-8 text-center text-destructive">Unauthorized — vendor access required.</div>;
  }

  const nav = [
    { name: "Dashboard", href: "/vendor", icon: LayoutDashboard, badge: 0 },
    { name: "My Products", href: "/vendor/products", icon: Package, badge: 0 },
    { name: "My Orders", href: "/vendor/orders", icon: ShoppingCart, badge: counts.orders },
    { name: "Disputes", href: "/vendor/disputes", icon: AlertTriangle, badge: counts.disputes },
    { name: "Featured", href: "/vendor/featured", icon: Star, badge: 0 },
    { name: "Withdrawals", href: "/vendor/withdrawals", icon: Banknote, badge: 0 },
    { name: "Chat with Admin", href: "/vendor/chat", icon: MessageSquare, badge: counts.chat },
    { name: "Transactions", href: "/vendor/transactions", icon: Receipt, badge: 0 },
    { name: "My Profile", href: "/vendor/profile", icon: Settings, badge: 0 },
  ];

  const totalBadge = counts.orders + counts.disputes + counts.chat;

  return (
    <div className="min-h-screen flex flex-col md:flex-row w-full">

      {/* ── Desktop sidebar ── */}
      <div className="w-64 bg-card border-r border-border flex-col h-screen sticky top-0 shrink-0 hidden md:flex">
        <div className="p-6 border-b border-border">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary text-primary-foreground flex items-center justify-center font-display font-bold rounded">
              CS
            </div>
            <span className="font-display font-bold tracking-tight">Vendor Panel</span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {nav.map(item => (
            <Link key={item.href} href={item.href}>
              <div className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors cursor-pointer ${location === item.href ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}>
                <item.icon className="w-5 h-5 shrink-0" />
                <span className="flex-1">{item.name}</span>
                <NavBadge count={item.badge} />
              </div>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-border space-y-2">
          <button
            onClick={toggleMute}
            data-testid="button-toggle-sound"
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary cursor-pointer transition-colors text-sm"
          >
            {muted ? <BellOff className="w-5 h-5 text-muted-foreground" /> : <Bell className="w-5 h-5 text-primary" />}
            {muted ? "Sounds Off" : "Sounds On"}
          </button>
          <Link href="/">
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary cursor-pointer">
              <ArrowLeft className="w-5 h-5" /> Back to Shop
            </div>
          </Link>
          <div onClick={() => logout()} className="flex items-center gap-3 px-4 py-3 rounded-xl text-destructive hover:bg-destructive/10 cursor-pointer">
            <LogOut className="w-5 h-5" /> Log out
          </div>
        </div>
      </div>

      {/* ── Mobile top bar ── */}
      <header className="md:hidden sticky top-0 z-40 flex items-center gap-3 px-4 h-14 bg-card border-b border-border shrink-0">
        <button
          className="relative w-9 h-9 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          data-testid="button-mobile-menu-vendor"
        >
          <Menu className="w-5 h-5" />
          {totalBadge > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-primary text-primary-foreground text-[9px] font-bold rounded-full flex items-center justify-center">
              {totalBadge > 99 ? "99+" : totalBadge}
            </span>
          )}
        </button>
        <div className="flex items-center gap-2 flex-1">
          <div className="w-7 h-7 bg-primary text-primary-foreground flex items-center justify-center font-display font-bold rounded text-sm">CS</div>
          <span className="font-display font-bold tracking-tight text-sm">Vendor Panel</span>
        </div>
      </header>

      {/* ── Mobile drawer overlay ── */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          {/* Drawer panel */}
          <div className="absolute left-0 top-0 bottom-0 w-72 bg-card border-r border-border flex flex-col shadow-2xl animate-in slide-in-from-left duration-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-primary text-primary-foreground flex items-center justify-center font-display font-bold rounded text-sm">CS</div>
                <span className="font-display font-bold tracking-tight">Vendor Panel</span>
              </div>
              <button
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
              {nav.map(item => (
                <Link key={item.href} href={item.href} onClick={() => setDrawerOpen(false)}>
                  <div className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors cursor-pointer ${location === item.href ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}>
                    <item.icon className="w-5 h-5 shrink-0" />
                    <span className="flex-1">{item.name}</span>
                    <NavBadge count={item.badge} />
                  </div>
                </Link>
              ))}
            </nav>

            <div className="p-4 border-t border-border space-y-1 shrink-0">
              <button
                onClick={() => { toggleMute(); }}
                data-testid="button-toggle-sound-mobile"
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary cursor-pointer transition-colors text-sm"
              >
                {muted ? <BellOff className="w-5 h-5" /> : <Bell className="w-5 h-5 text-primary" />}
                {muted ? "Sounds Off" : "Sounds On"}
              </button>
              <Link href="/" onClick={() => setDrawerOpen(false)}>
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary cursor-pointer">
                  <ArrowLeft className="w-5 h-5" /> Back to Shop
                </div>
              </Link>
              <div onClick={() => { setDrawerOpen(false); logout(); }} className="flex items-center gap-3 px-4 py-3 rounded-xl text-destructive hover:bg-destructive/10 cursor-pointer">
                <LogOut className="w-5 h-5" /> Log out
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Main content ── */}
      <main ref={mainRef} className="flex-1 overflow-auto bg-wavy-pattern">
        {children}
      </main>
    </div>
  );
}
