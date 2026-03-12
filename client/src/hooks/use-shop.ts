import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { ProductWithCategory, Category, ReviewWithUser } from "@shared/schema";

export function useProducts(options?: { refetchInterval?: number }) {
  return useQuery({
    queryKey: [api.products.list.path],
    queryFn: async () => {
      const res = await fetch(api.products.list.path);
      if (!res.ok) throw new Error("Failed to fetch products");
      return (await res.json()) as ProductWithCategory[];
    },
    ...options,
  });
}

export function useProduct(slug: string) {
  return useQuery({
    queryKey: [api.products.get.path, slug],
    queryFn: async () => {
      const url = buildUrl(api.products.get.path, { slug });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch product");
      return (await res.json()) as ProductWithCategory & { reviews: ReviewWithUser[] };
    },
    enabled: !!slug,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: [api.categories.list.path],
    queryFn: async () => {
      const res = await fetch(api.categories.list.path);
      if (!res.ok) throw new Error("Failed to fetch categories");
      return (await res.json()) as Category[];
    },
  });
}

export function useProductReviews(productId: number, page: number = 1) {
  return useQuery({
    queryKey: ['/api/product-reviews', productId, page],
    queryFn: async () => {
      const res = await fetch(`/api/products/${productId}/reviews?page=${page}`);
      if (!res.ok) throw new Error("Failed to fetch reviews");
      return res.json() as Promise<{ reviews: ReviewWithUser[]; total: number; page: number; perPage: number; totalPages: number }>;
    },
    enabled: !!productId,
  });
}

export function useProductReviewsBySlug(slug: string, page: number = 1) {
  return useQuery({
    queryKey: ['/api/product-reviews-slug', slug, page],
    queryFn: async () => {
      const res = await fetch(`/api/products/${slug}/reviews?page=${page}`);
      if (!res.ok) throw new Error("Failed to fetch reviews");
      return res.json() as Promise<{ reviews: ReviewWithUser[]; total: number; page: number; perPage: number; totalPages: number }>;
    },
    enabled: !!slug,
  });
}

export function useCanReview(productId: number | undefined) {
  return useQuery({
    queryKey: ['/api/can-review', productId],
    queryFn: async () => {
      const res = await fetch(`/api/reviews/can-review/${productId}`, { credentials: 'include' });
      if (!res.ok) return { canReview: false, alreadyReviewed: false };
      return res.json() as Promise<{ canReview: boolean; alreadyReviewed: boolean }>;
    },
    enabled: !!productId,
  });
}

export function useCreateReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { productId: number; rating: number; comment: string }) => {
      const res = await fetch('/api/reviews', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message || "Failed to submit review"); }
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/product-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['/api/product-reviews-slug'] });
      queryClient.invalidateQueries({ queryKey: ['/api/can-review', variables.productId] });
      queryClient.invalidateQueries({ queryKey: [api.products.get.path] });
    },
  });
}

export function useVendorPublicProfile(vendorId: number | undefined) {
  return useQuery({
    queryKey: ['/api/vendor-profile', vendorId],
    queryFn: async () => {
      const res = await fetch(`/api/vendors/${vendorId}/profile`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!vendorId,
  });
}

export function useVendorApplicationStatus() {
  return useQuery({
    queryKey: ['/api/become-vendor/status'],
    queryFn: async () => {
      const res = await fetch('/api/become-vendor/status', { credentials: 'include' });
      if (!res.ok) return null;
      return res.json();
    },
  });
}
