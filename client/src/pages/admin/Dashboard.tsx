import { AdminLayout } from "@/components/AdminLayout";
import { useAdminDashboard } from "@/hooks/use-admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPHP } from "@/lib/utils";
import { DollarSign, Users, ShoppingCart, AlertTriangle, Banknote, Upload, ClipboardList, Clock } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Link } from "wouter";

export default function AdminDashboard() {
  const { data: stats, isLoading } = useAdminDashboard();

  if (isLoading) return <AdminLayout><div className="p-8">Loading...</div></AdminLayout>;

  const chartData = [
    { name: "Jan", sales: 4000 },
    { name: "Feb", sales: 3000 },
    { name: "Mar", sales: 5000 },
    { name: "Apr", sales: 4500 },
    { name: "May", sales: 6000 },
    { name: "Jun", sales: stats?.totalSales ? stats.totalSales / 100 : 0 },
  ];

  const pendingStats = [
    {
      label: "Pending Vendor Apps",
      value: (stats as any)?.pendingVendorApplications ?? 0,
      icon: ClipboardList,
      href: "/admin/vendor-applications",
      color: "text-blue-400",
      bg: "bg-blue-500/10 border-blue-500/20"
    },
    {
      label: "Pending Withdrawals",
      value: (stats as any)?.pendingWithdrawals ?? 0,
      icon: Banknote,
      href: "/admin/withdrawals",
      color: "text-yellow-400",
      bg: "bg-yellow-500/10 border-yellow-500/20"
    },
    {
      label: "Pending Deposits",
      value: (stats as any)?.pendingDeposits ?? 0,
      icon: Upload,
      href: "/admin/deposits",
      color: "text-green-400",
      bg: "bg-green-500/10 border-green-500/20"
    },
    {
      label: "Pending Orders",
      value: (stats as any)?.pendingOrdersCount ?? 0,
      icon: Clock,
      href: "/admin/orders",
      color: "text-orange-400",
      bg: "bg-orange-500/10 border-orange-500/20"
    },
  ];

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">Overview</h1>
          <p className="text-muted-foreground">Store performance and statistics.</p>
        </div>

        {/* Main metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Sales</CardTitle>
              <DollarSign className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-display font-bold">{formatPHP(stats?.totalSales)}</div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active Users</CardTitle>
              <Users className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-display font-bold">{stats?.totalUsers || 0}</div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Orders</CardTitle>
              <ShoppingCart className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-display font-bold">{stats?.totalOrders || 0}</div>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Vendors</CardTitle>
              <Users className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-display font-bold">{(stats as any)?.totalVendors || 0}</div>
            </CardContent>
          </Card>
        </div>

        {/* Pending actions */}
        <div>
          <h2 className="text-lg font-semibold mb-4">Pending Actions</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {pendingStats.map(stat => (
              <Link key={stat.label} href={stat.href}>
                <div className={`${stat.bg} border rounded-xl p-4 cursor-pointer hover:opacity-80 transition-opacity`} data-testid={`stat-${stat.label.toLowerCase().replace(/\s+/g, '-')}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <stat.icon className={`w-4 h-4 ${stat.color}`} />
                    <span className="text-xs text-muted-foreground">{stat.label}</span>
                  </div>
                  <p className={`text-2xl font-display font-bold ${stat.color}`}>{stat.value}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Wallet balances */}
        {((stats as any)?.totalPendingBalance !== undefined || (stats as any)?.totalVendorWallet !== undefined) && (
          <div className="grid grid-cols-2 gap-4">
            <Card className="bg-card border-border">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Vendor Pending Balance</CardTitle>
                <Clock className="w-4 h-4 text-yellow-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-display font-bold text-yellow-400">{formatPHP((stats as any)?.totalPendingBalance || 0)}</div>
                <p className="text-xs text-muted-foreground mt-1">Awaiting buyer confirmation</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Vendor Wallets</CardTitle>
                <Banknote className="w-4 h-4 text-green-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-display font-bold text-green-400">{formatPHP((stats as any)?.totalVendorWallet || 0)}</div>
                <p className="text-xs text-muted-foreground mt-1">Confirmed vendor earnings</p>
              </CardContent>
            </Card>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="bg-card border-border lg:col-span-2">
            <CardHeader>
              <CardTitle>Revenue Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" stroke="#666" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="#666" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `$${value}`} />
                    <Tooltip cursor={{fill: '#333'}} contentStyle={{backgroundColor: '#1a1a1a', border: '1px solid #333', borderRadius: '8px'}} />
                    <Bar dataKey="sales" fill="#AAAAAA" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Low Stock Alerts</CardTitle>
              <AlertTriangle className="w-4 h-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {stats?.lowStockProducts?.length === 0 ? (
                  <p className="text-sm text-muted-foreground">All products are well stocked.</p>
                ) : (
                  stats?.lowStockProducts?.map((p: any) => (
                    <div key={p.id} className="flex justify-between items-center">
                      <span className="text-sm truncate pr-4">{p.name}</span>
                      <span className="text-sm font-bold text-destructive px-2 py-1 bg-destructive/10 rounded">{p.stock} left</span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
