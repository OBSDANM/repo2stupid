import { useState } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useQuery } from "@tanstack/react-query";
import { formatPHP } from "@/lib/utils";
import { ArrowDownLeft, ArrowUpRight, Search, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { WalletTransaction } from "@shared/schema";

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  credit:     { label: "Credit",     color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20" },
  debit:      { label: "Debit",      color: "bg-red-500/15 text-red-400 border-red-500/20" },
  order:      { label: "Order",      color: "bg-blue-500/15 text-blue-400 border-blue-500/20" },
  withdrawal: { label: "Withdrawal", color: "bg-orange-500/15 text-orange-400 border-orange-500/20" },
  deposit:    { label: "Deposit",    color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20" },
  featured:   { label: "Featured",   color: "bg-yellow-500/15 text-yellow-400 border-yellow-500/20" },
  vip:        { label: "VIP",        color: "bg-purple-500/15 text-purple-400 border-purple-500/20" },
  refund:     { label: "Refund",     color: "bg-teal-500/15 text-teal-400 border-teal-500/20" },
};

const ALL_TYPES = ["all", ...Object.keys(TYPE_CONFIG)];

function formatDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-PH", {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export default function VendorTransactions() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const { data: transactions = [], isLoading } = useQuery<WalletTransaction[]>({
    queryKey: ["/api/vendor/transactions"],
  });

  const filtered = transactions.filter(tx => {
    const matchType = typeFilter === "all" || tx.type === typeFilter;
    const matchSearch = !search || tx.description.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  const totalCredits = filtered.filter(tx => tx.amount > 0).reduce((s, tx) => s + tx.amount, 0);
  const totalDebits = filtered.filter(tx => tx.amount < 0).reduce((s, tx) => s + Math.abs(tx.amount), 0);

  return (
    <VendorLayout>
      <div className="p-6 md:p-8 space-y-6 max-w-5xl mx-auto">
        <div>
          <h1 className="text-2xl font-display font-bold">Transaction History</h1>
          <p className="text-muted-foreground text-sm mt-1">Your complete wallet ledger — credits, debits, and everything in between.</p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4">
          <div className="glass-morphism rounded-2xl p-5 border border-emerald-500/10">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1 flex items-center gap-1.5">
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />Total In
            </p>
            <p className="text-2xl font-display font-black text-emerald-400">{formatPHP(totalCredits)}</p>
            <p className="text-xs text-muted-foreground mt-1">{filtered.filter(tx => tx.amount > 0).length} credit entries</p>
          </div>
          <div className="glass-morphism rounded-2xl p-5 border border-red-500/10">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1 flex items-center gap-1.5">
              <ArrowUpRight className="w-3.5 h-3.5 text-red-400" />Total Out
            </p>
            <p className="text-2xl font-display font-black text-red-400">{formatPHP(totalDebits)}</p>
            <p className="text-xs text-muted-foreground mt-1">{filtered.filter(tx => tx.amount < 0).length} debit entries</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9 bg-background"
              placeholder="Search transactions..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              data-testid="input-tx-search"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <Filter className="w-4 h-4 text-muted-foreground shrink-0" />
            {ALL_TYPES.map(t => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                data-testid={`filter-tx-${t}`}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-colors border ${
                  typeFilter === t
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-secondary"
                }`}
              >
                {t === "all" ? "All Types" : (TYPE_CONFIG[t]?.label ?? t)}
              </button>
            ))}
          </div>
        </div>

        {/* Transaction List */}
        <div className="glass-morphism rounded-2xl border border-border overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center text-muted-foreground">Loading transactions...</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <p className="font-medium">No transactions found</p>
              <p className="text-xs mt-1 opacity-60">Try changing the filter or search term.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map((tx, i) => {
                const isCredit = tx.amount > 0;
                const cfg = TYPE_CONFIG[tx.type] ?? { label: tx.type, color: "bg-secondary text-muted-foreground border-border" };
                return (
                  <div
                    key={tx.id}
                    className="flex items-center gap-4 px-5 py-4 hover:bg-secondary/30 transition-colors"
                    data-testid={`row-tx-${tx.id}`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isCredit ? "bg-emerald-500/10" : "bg-red-500/10"}`}>
                      {isCredit
                        ? <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                        : <ArrowUpRight className="w-4 h-4 text-red-400" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{tx.description}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{formatDate(tx.createdAt)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className={`font-display font-black text-base ${isCredit ? "text-emerald-400" : "text-red-400"}`}>
                        {isCredit ? "+" : ""}{formatPHP(tx.amount)}
                      </span>
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${cfg.color}`}>
                        {cfg.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {filtered.length > 0 && (
          <p className="text-xs text-muted-foreground text-center">
            Showing {filtered.length} of {transactions.length} transactions
          </p>
        )}
      </div>
    </VendorLayout>
  );
}
