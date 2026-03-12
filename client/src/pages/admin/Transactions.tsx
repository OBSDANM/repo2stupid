import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAdminTransactions } from "@/hooks/use-admin";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatPHP } from "@/lib/utils";
import { ArrowDownLeft, ArrowUpRight, CreditCard, Search, X, ChevronLeft, ChevronRight } from "lucide-react";

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  credit: { label: "Credit", color: "bg-green-500/20 text-green-400 border-green-500/30" },
  debit: { label: "Debit", color: "bg-red-500/20 text-red-400 border-red-500/30" },
  order: { label: "Order", color: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  vip: { label: "VIP", color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  featured: { label: "Featured", color: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
  deposit: { label: "Deposit", color: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30" },
  withdrawal: { label: "Withdrawal", color: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
};

const PAGE_SIZE = 50;

export default function AdminTransactions() {
  const { data: transactions, isLoading } = useAdminTransactions();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = (transactions ?? []).filter(tx => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const username = ((tx as any).user?.username ?? `${(tx as any).userId}`).toLowerCase();
    const desc = ((tx as any).description ?? "").toLowerCase();
    const type = ((tx as any).type ?? "").toLowerCase();
    return username.includes(q) || desc.includes(q) || type.includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const totalCredits = filtered.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const totalDebits = filtered.filter(t => t.amount < 0).reduce((s, t) => s + t.amount, 0);

  const handleSearch = (val: string) => {
    setSearch(val);
    setPage(1);
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              <CreditCard className="w-7 h-7" /> Transactions
            </h1>
            <p className="text-muted-foreground">All wallet transactions across the platform.</p>
          </div>
          {!isLoading && (
            <p className="text-sm text-muted-foreground shrink-0">
              {filtered.length} of {transactions?.length ?? 0} records
            </p>
          )}
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            className="pl-9 pr-9 bg-card border-border h-10"
            placeholder="Search by username, type, or description…"
            value={search}
            onChange={e => handleSearch(e.target.value)}
            data-testid="input-tx-search"
          />
          {search && (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => handleSearch("")}
              data-testid="button-clear-tx-search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground mb-1">{search ? "Filtered" : "Total"} Records</p>
            <p className="text-2xl font-display font-bold">{filtered.length}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground mb-1">Total In</p>
            <p className="text-2xl font-display font-bold text-green-400">{formatPHP(totalCredits)}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground mb-1">Total Out</p>
            <p className="text-2xl font-display font-bold text-red-400">{formatPHP(Math.abs(totalDebits))}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground mb-1">Featured Revenue</p>
            <p className="text-2xl font-display font-bold text-purple-400">
              {formatPHP(Math.abs(filtered.filter(t => t.type === 'featured').reduce((s, t) => s + t.amount, 0)))}
            </p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                    {search ? `No transactions matching "${search}"` : "No transactions yet."}
                  </TableCell>
                </TableRow>
              ) : paginated.map((tx: any) => (
                <TableRow key={tx.id} className="border-border" data-testid={`row-tx-${tx.id}`}>
                  <TableCell className="font-medium">{tx.user?.username || `#${tx.userId}`}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={TYPE_CONFIG[tx.type]?.color || "bg-secondary text-muted-foreground"}>
                      {TYPE_CONFIG[tx.type]?.label || tx.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-[220px] truncate">{tx.description}</TableCell>
                  <TableCell>
                    <div className={`flex items-center gap-1.5 font-bold font-mono ${tx.amount > 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {tx.amount > 0 ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                      {tx.amount > 0 ? '+' : ''}{formatPHP(tx.amount)}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{new Date(tx.createdAt).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {!isLoading && filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                data-testid="button-tx-prev"
                className="h-8 px-3"
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Prev
              </Button>
              <span className="text-sm font-medium px-2">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                data-testid="button-tx-next"
                className="h-8 px-3"
              >
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
