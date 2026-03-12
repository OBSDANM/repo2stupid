import { Switch, Route, useLocation } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import Home from "@/pages/Home";
import Shop from "@/pages/Shop";
import ProductDetail from "@/pages/ProductDetail";
import Cart from "@/pages/Cart";
import Checkout from "@/pages/Checkout";
import Dashboard from "@/pages/Dashboard";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import BecomeVendor from "@/pages/BecomeVendor";
import UserProfile from "@/pages/Profile";
import ExchangerPanel from "@/pages/Exchanger";

import AdminDashboard from "@/pages/admin/Dashboard";
import AdminProducts from "@/pages/admin/Products";
import AdminUsers from "@/pages/admin/Users";
import AdminOrders from "@/pages/admin/Orders";
import AdminVendors from "@/pages/admin/Vendors";
import AdminDisputes from "@/pages/admin/Disputes";
import AdminTransactions from "@/pages/admin/Transactions";
import AdminFeatured from "@/pages/admin/Featured";
import AdminVendorChat from "@/pages/admin/VendorChat";
import AdminWithdrawals from "@/pages/admin/Withdrawals";
import AdminDeposits from "@/pages/admin/Deposits";

import VendorDashboard from "@/pages/vendor/Dashboard";
import VendorProducts from "@/pages/vendor/Products";
import VendorOrders from "@/pages/vendor/Orders";
import VendorDisputes from "@/pages/vendor/Disputes";
import VendorFeatured from "@/pages/vendor/Featured";
import VendorChat from "@/pages/vendor/Chat";
import VendorWithdrawals from "@/pages/vendor/Withdrawals";
import VendorProfile from "@/pages/vendor/Profile";
import VendorTransactions from "@/pages/vendor/Transactions";
import AdminVendorApplications from "@/pages/admin/VendorApplications";
import AdminSiteConfig from "@/pages/admin/SiteConfig";
import AdminAnnouncements from "@/pages/admin/Announcements";
import AdminHomeSections from "@/pages/admin/HomeSections";
import AdminProfile from "@/pages/admin/Profile";
import VendorPublicProfile from "@/pages/VendorProfile";
import { AnnouncementPopup } from "@/components/AnnouncementPopup";

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location]);
  return null;
}

function Router() {
  return (
    <>
      <ScrollToTop />
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/shop" component={Shop} />
        <Route path="/product/:slug" component={ProductDetail} />
        <Route path="/cart" component={Cart} />
        <Route path="/checkout" component={Checkout} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/profile" component={UserProfile} />
        <Route path="/exchanger" component={ExchangerPanel} />
        <Route path="/login" component={Login} />
        <Route path="/register" component={Register} />
        <Route path="/become-vendor" component={BecomeVendor} />

        <Route path="/admin" component={AdminDashboard} />
        <Route path="/admin/products" component={AdminProducts} />
        <Route path="/admin/users" component={AdminUsers} />
        <Route path="/admin/orders" component={AdminOrders} />
        <Route path="/admin/vendors" component={AdminVendors} />
        <Route path="/admin/disputes" component={AdminDisputes} />
        <Route path="/admin/transactions" component={AdminTransactions} />
        <Route path="/admin/featured" component={AdminFeatured} />
        <Route path="/admin/vendor-chat" component={AdminVendorChat} />
        <Route path="/admin/withdrawals" component={AdminWithdrawals} />
        <Route path="/admin/deposits" component={AdminDeposits} />

        <Route path="/vendor" component={VendorDashboard} />
        <Route path="/vendor/products" component={VendorProducts} />
        <Route path="/vendor/orders" component={VendorOrders} />
        <Route path="/vendor/disputes" component={VendorDisputes} />
        <Route path="/vendor/featured" component={VendorFeatured} />
        <Route path="/vendor/chat" component={VendorChat} />
        <Route path="/vendor/withdrawals" component={VendorWithdrawals} />
        <Route path="/vendor/transactions" component={VendorTransactions} />
        <Route path="/vendor/profile" component={VendorProfile} />

        <Route path="/admin/vendor-applications" component={AdminVendorApplications} />
        <Route path="/admin/site-config" component={AdminSiteConfig} />
        <Route path="/admin/announcements" component={AdminAnnouncements} />
        <Route path="/admin/home-sections" component={AdminHomeSections} />
        <Route path="/admin/profile" component={AdminProfile} />
        <Route path="/vendors/:id" component={VendorPublicProfile} />

        <Route component={NotFound} />
      </Switch>
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <AnnouncementPopup />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
