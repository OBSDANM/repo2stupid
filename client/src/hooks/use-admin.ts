import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { User, Product, Category, DashboardStats, OrderWithDetails, CreateProductRequest, UpdateProductRequest, CreateCategoryRequest, VendorWithUser, InsertVendor, DisputeWithDetails } from "@shared/schema";

export function useAdminDashboard() {
  return useQuery<DashboardStats>({
    queryKey: [api.admin.dashboard.path],
    queryFn: async () => {
      const res = await fetch(api.admin.dashboard.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch admin stats");
      return res.json();
    },
  });
}

export function useAdminUsers() {
  return useQuery<User[]>({
    queryKey: [api.admin.users.path],
    queryFn: async () => {
      const res = await fetch(api.admin.users.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    },
  });
}

export function useAdminUpdateWallet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, amount, type, description }: { userId: number; amount: number; type: 'credit'|'debit'; description: string }) => {
      const url = buildUrl(api.admin.updateWallet.path, { userId });
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount, type, description }), credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/transactions'] });
    },
  });
}

export function useAdminGrantVip() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, durationDays }: { userId: number; durationDays: number }) => {
      const url = buildUrl(api.admin.vip.grant.path, { userId });
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ durationDays }), credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.admin.users.path] }); },
  });
}

export function useAdminDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: number) => {
      const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.admin.users.path] }); },
  });
}

export function useAdminOrders() {
  return useQuery<OrderWithDetails[]>({
    queryKey: [api.admin.orders.list.path],
    queryFn: async () => {
      const res = await fetch(api.admin.orders.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch orders");
      return res.json();
    },
  });
}

export function useAdminUpdateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, trackingNumber }: { id: number; status: string; trackingNumber?: string }) => {
      const url = buildUrl(api.admin.orders.update.path, { id });
      const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, trackingNumber }), credentials: "include" });
      if (!res.ok) throw new Error("Failed to update order");
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.admin.orders.list.path] }); },
  });
}

export function useAdminCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateProductRequest) => {
      const res = await fetch(api.admin.products.create.path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), credentials: "include" });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message || "Failed to create product"); }
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.products.list.path] }); },
  });
}

export function useAdminUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: { id: number } & UpdateProductRequest) => {
      const url = buildUrl(api.admin.products.update.path, { id });
      const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), credentials: "include" });
      if (!res.ok) {
        const e = await res.json().catch(() => ({ message: "Failed to update product" }));
        throw new Error(e.message || "Failed to update product");
      }
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.products.list.path] }); },
  });
}

export function useAdminDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.admin.products.delete.path, { id });
      const res = await fetch(url, { method: "DELETE", credentials: "include" });
      if (!res.ok) { const e = await res.json().catch(() => ({ message: "Failed to delete product" })); throw new Error(e.message || "Failed to delete product"); }
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.products.list.path] }); },
  });
}

export function useAdminCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateCategoryRequest) => {
      const res = await fetch(api.admin.categories.create.path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), credentials: "include" });
      if (!res.ok) throw new Error("Failed to create category");
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.categories.list.path] }); },
  });
}

export function useAdminDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.admin.categories.delete.path, { id });
      const res = await fetch(url, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Failed to delete category");
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.categories.list.path] }); },
  });
}

export function useAdminVendors() {
  return useQuery<VendorWithUser[]>({
    queryKey: [api.admin.vendors.list.path],
    queryFn: async () => {
      const res = await fetch(api.admin.vendors.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch vendors");
      return res.json();
    },
  });
}

export function useAdminCreateVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertVendor) => {
      const res = await fetch(api.admin.vendors.create.path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), credentials: "include" });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
    },
  });
}

export function useAdminUpdateVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: { id: number } & Partial<InsertVendor>) => {
      const url = buildUrl(api.admin.vendors.update.path, { id });
      const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), credentials: "include" });
      if (!res.ok) throw new Error("Failed to update vendor");
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] }); },
  });
}

export function useAdminDeactivateVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/vendors/${id}/deactivate`, { method: "POST", credentials: "include" });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
    },
  });
}

export function useAdminActivateVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/vendors/${id}/activate`, { method: "POST", credentials: "include" });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
    },
  });
}

export function useAdminVendorWallet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, amount, type, description }: { id: number; amount: number; type: 'credit'|'debit'; description: string }) => {
      const url = buildUrl(api.admin.vendors.updateWallet.path, { id });
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount, type, description }), credentials: "include" });
      if (!res.ok) throw new Error("Failed to update vendor wallet");
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] }); },
  });
}

export function useAdminDisputes() {
  return useQuery<DisputeWithDetails[]>({
    queryKey: [api.admin.disputes.list.path],
    queryFn: async () => {
      const res = await fetch(api.admin.disputes.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch disputes");
      return res.json();
    },
  });
}

export function useAdminUpdateDispute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, adminNote }: { id: number; status: string; adminNote?: string }) => {
      const url = buildUrl(api.admin.disputes.update.path, { id });
      const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, adminNote }), credentials: "include" });
      if (!res.ok) throw new Error("Failed to update dispute");
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.admin.disputes.list.path] }); },
  });
}

export function useAdminTransactions() {
  return useQuery<any[]>({
    queryKey: ['/api/admin/transactions'],
    queryFn: async () => {
      const res = await fetch('/api/admin/transactions', { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch transactions");
      return res.json();
    },
  });
}

export function useAdminFeaturedListings() {
  return useQuery<any[]>({
    queryKey: ['/api/admin/featured'],
    queryFn: async () => {
      const res = await fetch('/api/admin/featured', { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch featured listings");
      return res.json();
    },
  });
}

export function useAdminGrantFeatured() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (productId: number) => {
      const res = await fetch('/api/admin/featured', { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId }), credentials: "include" });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/featured'] });
      queryClient.invalidateQueries({ queryKey: [api.products.list.path] });
    },
  });
}

export function useAdminRemoveFeatured() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/featured/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("Failed to remove featured listing");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/featured'] });
      queryClient.invalidateQueries({ queryKey: [api.products.list.path] });
    },
  });
}

export function useAdminRevokeVip() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: number) => {
      const res = await fetch(`/api/admin/users/${userId}/vip`, { method: "DELETE", credentials: "include" });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [api.admin.users.path] }); },
  });
}

export function useAdminDeleteVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/vendors/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/vendors/deleted'] });
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
    },
  });
}

export function useAdminDeletedVendors() {
  return useQuery<any[]>({
    queryKey: ['/api/admin/vendors/deleted'],
    queryFn: async () => {
      const res = await fetch('/api/admin/vendors/deleted', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to fetch deleted vendors");
      return res.json();
    },
  });
}

export function useAdminRestoreVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/vendors/${id}/restore`, { method: "POST", credentials: "include" });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/vendors/deleted'] });
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
    },
  });
}

export function useAdminVendorApplications() {
  return useQuery<any[]>({
    queryKey: ['/api/admin/vendor-applications'],
    queryFn: async () => {
      const res = await fetch('/api/admin/vendor-applications', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to fetch applications");
      return res.json();
    },
  });
}

export function useAdminProcessVendorApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, adminNote }: { id: number; status: 'approved' | 'rejected'; adminNote?: string }) => {
      const res = await fetch(`/api/admin/vendor-applications/${id}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, adminNote }),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/vendor-applications'] });
      queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
    },
  });
}

export function useAdminSetMaxPrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ vendorId, maxProductPrice }: { vendorId: number; maxProductPrice: number }) => {
      const res = await fetch(`/api/admin/vendors/${vendorId}/max-price`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxProductPrice }),
        credentials: 'include',
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] });
    },
  });
}

export function useAdminChangeUsername() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, username }: { userId: number; username: string }) => {
      const res = await fetch(`/api/admin/users/${userId}/username`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
      queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
    },
  });
}

export function useAdminChangeRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: number; role: string }) => {
      const url = buildUrl(api.admin.updateUserRole.path, { userId });
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'Failed to update role'); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.admin.users.path] });
      queryClient.invalidateQueries({ queryKey: [api.admin.vendors.list.path] });
    },
  });
}
