import { useState } from "react";
import { Layout } from "@/components/Layout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ArrowDownLeft, CheckCircle2, XCircle, Search, Clock, Image } from "lucide-react";
import { formatPHP } from "@/lib/utils";
import { Redirect } from "wouter";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  confirmed: "bg-green-500/20 text-green-400 border-green-500/30",
  declined: "bg-red-500/20 text-red-400 border-red-500/30",
};

export default function ExchangerPanel() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [selected, setSelected] = useState<any | null>(null);
  const [note, setNote] = useState("");
  const [action, setAction] = useState<'confirmed' | 'declined' | null>(null);

  if (!user || (user.role !== 'exchanger' && user.role !== 'admin')) {
    return <Redirect to="/" />;
  }

  const { data: deposits, isLoading } = useQuery<any[]>({
    queryKey: ['/api/exchanger/deposits'],
    queryFn: async () => {
      const res = await fetch('/api/exchanger/deposits', { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 15_000,
  });

  const processMutation = useMutation({
    mutationFn: async ({ id, status, adminNote }: { id: number; status: 'confirmed' | 'declined'; adminNote?: string }) => {
      const res = await fetch(`/api/exchanger/deposits/${id}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status, adminNote })
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['/api/exchanger/deposits'] });
      toast({ title: vars.status === 'confirmed' ? "Deposit confirmed — wallet credited" : "Deposit declined" });
      setSelected(null); setNote(""); setAction(null);
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
  });

  const filtered = deposits?.filter(d => {
    const matchStatus = !statusFilter || d.status === statusFilter;
    const matchSearch = !search || d.user?.username?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  }) || [];

  const pending = deposits?.filter(d => d.status === 'pending').length || 0;
  const totalConfirmed = deposits?.filter(d => d.status === 'confirmed').reduce((s: number, d: any) => s + d.amount, 0) || 0;

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold">Exchanger Panel</h1>
          <p className="text-muted-foreground mt-1">Review and process GCash / Maya deposit requests.</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
          <Card className="bg-card border-border">
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Pending</p>
              <p className="text-2xl font-bold text-yellow-400">{pending}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Total Deposits</p>
              <p className="text-2xl font-bold">{deposits?.length || 0}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border col-span-2 sm:col-span-1">
            <CardContent className="p-5">
              <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Confirmed Volume</p>
              <p className="text-2xl font-bold text-green-400">{formatPHP(totalConfirmed)}</p>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input className="bg-card pl-9 border-border" placeholder="Search by username..." value={search} onChange={e => setSearch(e.target.value)} data-testid="input-search-deposits" />
          </div>
          <div className="flex gap-2">
            {['', 'pending', 'confirmed', 'declined'].map(s => (
              <Button key={s} size="sm" variant={statusFilter === s ? 'default' : 'outline'} className="rounded-lg" onClick={() => setStatusFilter(s)} data-testid={`button-filter-${s || 'all'}`}>
                {s || 'All'}
              </Button>
            ))}
          </div>
        </div>

        <Card className="bg-card border-border">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground">Loading...</div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <Clock className="w-10 h-10 mx-auto mb-3" />
                <p>No deposit requests found.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filtered.map((d: any) => (
                  <div key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4" data-testid={`row-deposit-${d.id}`}>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center text-sm font-bold shrink-0">
                        {d.user?.username?.[0]?.toUpperCase() || '?'}
                      </div>
                      <div>
                        <p className="font-medium">{d.user?.username || 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">{new Date(d.createdAt).toLocaleString()} · <span className="uppercase">{d.method || 'gcash'}</span>{d.referenceNumber ? ` · Ref: ${d.referenceNumber}` : ''}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pl-12 sm:pl-0">
                      <p className="font-bold text-primary">{formatPHP(d.amount)}</p>
                      <Badge variant="outline" className={STATUS_COLORS[d.status] || ""}>{d.status}</Badge>
                      {d.screenshotData && (
                        <Button size="sm" variant="ghost" className="rounded-lg" onClick={() => { setSelected(d); setAction(null); setNote(""); }} data-testid={`button-view-deposit-${d.id}`}>
                          <Image className="w-4 h-4 mr-1" /> Proof
                        </Button>
                      )}
                      {d.status === 'pending' && (
                        <>
                          <Button size="sm" className="rounded-lg bg-green-600 hover:bg-green-700 text-white" onClick={() => { setSelected(d); setAction('confirmed'); setNote(""); }} data-testid={`button-confirm-deposit-${d.id}`}>
                            <CheckCircle2 className="w-4 h-4 mr-1" /> Confirm
                          </Button>
                          <Button size="sm" variant="destructive" className="rounded-lg" onClick={() => { setSelected(d); setAction('declined'); setNote(""); }} data-testid={`button-decline-deposit-${d.id}`}>
                            <XCircle className="w-4 h-4 mr-1" /> Decline
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Process / View Screenshot Dialog */}
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) { setSelected(null); setAction(null); setNote(""); } }}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle>{action ? (action === 'confirmed' ? 'Confirm Deposit' : 'Decline Deposit') : 'Deposit Screenshot'}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">User</span>
                <span className="font-medium">{selected.user?.username}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-bold text-primary">{formatPHP(selected.amount)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Method</span>
                <span className="uppercase font-medium">{selected.method || 'gcash'}</span>
              </div>
              {selected.referenceNumber && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Reference #</span>
                  <span className="font-medium">{selected.referenceNumber}</span>
                </div>
              )}
              {selected.screenshotData && (
                <div className="rounded-xl overflow-hidden border border-border">
                  <img src={`data:${selected.screenshotMime};base64,${selected.screenshotData}`} alt="Payment proof" className="w-full object-contain max-h-64" />
                </div>
              )}
              {action && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Note (optional)</label>
                  <Textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Optional note to user..." className="bg-background" data-testid="input-process-note" />
                </div>
              )}
              {action && (
                <Button
                  className={`w-full ${action === 'confirmed' ? 'bg-green-600 hover:bg-green-700' : ''}`}
                  variant={action === 'declined' ? 'destructive' : 'default'}
                  disabled={processMutation.isPending}
                  onClick={() => processMutation.mutate({ id: selected.id, status: action, adminNote: note })}
                  data-testid="button-process-deposit"
                >
                  {action === 'confirmed' ? <><CheckCircle2 className="w-4 h-4 mr-2" /> Confirm & Credit Wallet</> : <><XCircle className="w-4 h-4 mr-2" /> Decline Deposit</>}
                </Button>
              )}
              {!action && selected.status === 'pending' && (
                <div className="flex gap-2">
                  <Button className="flex-1 bg-green-600 hover:bg-green-700" onClick={() => setAction('confirmed')} data-testid="button-set-confirm">
                    <CheckCircle2 className="w-4 h-4 mr-2" /> Confirm
                  </Button>
                  <Button variant="destructive" className="flex-1" onClick={() => setAction('declined')} data-testid="button-set-decline">
                    <XCircle className="w-4 h-4 mr-2" /> Decline
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
