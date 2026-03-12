import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { LayoutDashboard, Users, Package, ShoppingCart, LogOut, ArrowLeft, Store, AlertTriangle, CreditCard, MessageSquare, Star, Banknote, Upload, ClipboardList, Settings, Menu, X, Megaphone, Bell, BellOff, UserCog, Layers } from "lucide-react";
import { useAdminNotifications, useSoundMute } from "@/hooks/use-notifications";

function NavBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="ml-auto min-w-[20px] h-5 px-1.5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  const { counts, markSeen, rawCounts } = useAdminNotifications();
  const { muted, toggle: toggleMute } = useSoundMute();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const saved = sessionStorage.getItem(`scroll-admin-${location}`);
    el.scrollTop = saved ? parseInt(saved, 10) : 0;
  }, [location]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => sessionStorage.setItem(`scroll-admin-${location}`, String(el.scrollTop));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [location]);

  const PAGE_TOPICS: Record<string, string> = {
    '/admin/orders': 'orders',
    '/admin/disputes': 'disputes',
    '/admin/vendor-applications': 'vendorApps',
    '/admin/deposits': 'deposits',
    '/admin/withdrawals': 'withdrawals',
    '/admin/vendor-chat': 'chat',
  };

  useEffect(() => {
    const topic = PAGE_TOPICS[location];
    if (topic && rawCounts) markSeen(topic);
  }, [location, rawCounts]);

  if (!user || user.role !== 'admin') {
    return <div className="p-8 text-center text-destructive">Unauthorized access</div>;
  }

  const nav = [
    { name: "Dashboard", href: "/admin", icon: LayoutDashboard, badge: 0 },
    { name: "Products", href: "/admin/products", icon: Package, badge: 0 },
    { name: "Users", href: "/admin/users", icon: Users, badge: 0 },
    { name: "Vendors", href: "/admin/vendors", icon: Store, badge: 0 },
    { name: "Vendor Apps", href: "/admin/vendor-applications", icon: ClipboardList, badge: counts.vendorApps },
    { name: "Orders", href: "/admin/orders", icon: ShoppingCart, badge: counts.orders },
    { name: "Disputes", href: "/admin/disputes", icon: AlertTriangle, badge: counts.disputes },
    { name: "Featured", href: "/admin/featured", icon: Star, badge: 0 },
    { name: "Transactions", href: "/admin/transactions", icon: CreditCard, badge: 0 },
    { name: "Withdrawals", href: "/admin/withdrawals", icon: Banknote, badge: counts.withdrawals },
    { name: "Deposits", href: "/admin/deposits", icon: Upload, badge: counts.deposits },
    { name: "Vendor Chat", href: "/admin/vendor-chat", icon: MessageSquare, badge: counts.chat },
    { name: "Home Sections", href: "/admin/home-sections", icon: Layers, badge: 0 },
    { name: "Announcements", href: "/admin/announcements", icon: Megaphone, badge: 0 },
    { name: "Site Config", href: "/admin/site-config", icon: Settings, badge: 0 },
    { name: "My Profile", href: "/admin/profile", icon: UserCog, badge: 0 },
  ];

  const totalBadge = counts.orders + counts.disputes + counts.vendorApps + counts.withdrawals + counts.deposits + counts.chat;

  const SidebarContent = ({ onNav }: { onNav?: () => void }) => (
    <>
      <div className="p-6 border-b border-border shrink-0">
        <Link href="/" onClick={onNav} className="flex items-center gap-3">
          <div className="w-8 h-8 bg-primary text-primary-foreground flex items-center justify-center font-display font-bold rounded">
            CS
          </div>
          <span className="font-display font-bold tracking-tight">Admin Panel</span>
        </Link>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {nav.map(item => (
          <Link key={item.href + item.name} href={item.href} onClick={onNav}>
            <div className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors cursor-pointer ${location === item.href ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}>
              <item.icon className="w-5 h-5 shrink-0" />
              <span className="flex-1">{item.name}</span>
              <NavBadge count={item.badge} />
            </div>
          </Link>
        ))}
      </nav>

      <div className="p-4 border-t border-border space-y-2 shrink-0">
        <button
          onClick={() => { toggleMute(); }}
          data-testid="button-toggle-sound-admin"
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary cursor-pointer transition-colors text-sm"
        >
          {muted ? <BellOff className="w-5 h-5 text-muted-foreground" /> : <Bell className="w-5 h-5 text-primary" />}
          {muted ? "Sounds Off" : "Sounds On"}
        </button>
        <Link href="/vendor" onClick={onNav}>
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary cursor-pointer">
            <Store className="w-5 h-5" /> Vendor Panel
          </div>
        </Link>
        <Link href="/" onClick={onNav}>
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary cursor-pointer">
            <ArrowLeft className="w-5 h-5" /> Back to Shop
          </div>
        </Link>
        <div onClick={() => { logout(); onNav?.(); }} className="flex items-center gap-3 px-4 py-3 rounded-xl text-destructive hover:bg-destructive/10 cursor-pointer">
          <LogOut className="w-5 h-5" /> Log out
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row w-full">

      {/* ── Desktop sidebar ── */}
      <div className="w-64 bg-card border-r border-border flex-col h-screen sticky top-0 shrink-0 hidden md:flex">
        <SidebarContent />
      </div>

      {/* ── Mobile top bar ── */}
      <header className="md:hidden sticky top-0 z-40 flex items-center gap-3 px-4 h-14 bg-card border-b border-border shrink-0">
        <button
          className="relative w-9 h-9 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          data-testid="button-mobile-menu"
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
          <span className="font-display font-bold tracking-tight text-sm">Admin Panel</span>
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
                <span className="font-display font-bold tracking-tight">Admin Panel</span>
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
                <Link key={item.href + item.name} href={item.href} onClick={() => setDrawerOpen(false)}>
                  <div className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors cursor-pointer ${location === item.href ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}>
                    <item.icon className="w-5 h-5 shrink-0" />
                    <span className="flex-1">{item.name}</span>
                    <NavBadge count={item.badge} />
                  </div>
                </Link>
              ))}
            </nav>

            <div className="p-4 border-t border-border space-y-1 shrink-0">
              <Link href="/vendor" onClick={() => setDrawerOpen(false)}>
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-secondary cursor-pointer">
                  <Store className="w-5 h-5" /> Vendor Panel
                </div>
              </Link>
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
