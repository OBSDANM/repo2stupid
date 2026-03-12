import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { WalletTransaction } from "@shared/schema";

export function useWalletHistory() {
  return useQuery({
    queryKey: [api.wallet.history.path],
    queryFn: async () => {
      const res = await fetch(api.wallet.history.path, { credentials: "include" });
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Failed to fetch wallet history");
      return (await res.json()) as WalletTransaction[];
    },
  });
}
