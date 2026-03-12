import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, XCircle, Search, Upload } from "lucide-react";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  confirmed: "bg-green-500/20 text-green-400 border-green-500/30",
  declined: "bg-destructive/20 text-destructive border-destructive/30",
};

export default function AdminDeposits() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<any>(null);
  const [action, setAction] = useState<'confirmed' | 'declined' | null>(null);
  const [adminNote, setAdminNote] = useState("");

  const { data: rawDeposits, isLoading } = useQuery<any>({
    queryKey: ['/api/admin/deposits'],
    queryFn: async () => {
      const res = await fetch('/api/admin/deposits', { credentials: 'include' });
      if (!res.ok) throw new Error("Failed to fetch deposits");
      return res.json();
    },
    refetchInterval: 15000,
  });
  const deposits: any[] = Array.isArray(rawDeposits) ? rawDeposits : [];

  const processMutation = useMutation({
    mutationFn: async ({ id, status, adminNote }: any) => {
      const res = await fetch(`/api/admin/deposits/${id}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, adminNote }),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['/api/admin/deposits'] });
      toast({ title: vars.status === 'confirmed' ? "Deposit confirmed — wallet credited" : "Deposit declined" });
      setSelected(null); setAction(null); setAdminNote("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
  });

  const filtered = deposits.filter(d => {
    const q = search.toLowerCase();
    return !q || d.user?.username?.toLowerCase().includes(q) || String(d.amount).includes(q) || d.status.includes(q);
  }) || [];

  const pending = filtered.filter(d => d.status === 'pending');
  const totalConfirmed = deposits.filter(d => d.status === 'confirmed').reduce((s: number, d: any) => s + d.amount, 0) || 0;

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">User Deposits</h1>
          <p className="text-muted-foreground">Review wallet top-up requests submitted by users.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-morphism p-5 rounded-2xl">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Pending</p>
            <p className="text-2xl font-bold text-yellow-400">{pending.length}</p>
          </div>
          <div className="glass-morphism p-5 rounded-2xl">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Total Confirmed</p>
            <p className="text-2xl font-bold text-green-400">{formatPHP(totalConfirmed)}</p>
          </div>
          <div className="glass-morphism p-5 rounded-2xl">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">All Requests</p>
            <p className="text-2xl font-bold">{deposits.length || 0}</p>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="bg-card pl-9 border-border" placeholder="Search by username or status..." value={search} onChange={e => setSearch(e.target.value)} data-testid="input-search-deposits" />
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Screenshot</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Processed</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground"><Upload className="w-10 h-10 mx-auto mb-3 text-muted-foreground" /><p>No deposit requests yet.</p></TableCell></TableRow>
              ) : filtered.map((d: any) => (
                <TableRow key={d.id} className="border-border" data-testid={`row-deposit-${d.id}`}>
                  <TableCell className="font-medium">{d.user?.username}</TableCell>
                  <TableCell className="font-bold text-primary">{formatPHP(d.amount)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={STATUS_COLORS[d.status] || ""}>{d.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {d.screenshotData ? (
                      <button
                        onClick={() => setSelected(d)}
                        className="text-xs text-primary hover:underline"
                        data-testid={`button-view-screenshot-${d.id}`}
                      >
                        View Screenshot
                      </button>
                    ) : <span className="text-muted-foreground text-sm">—</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{d.createdAt ? format(new Date(d.createdAt), 'MMM d, yyyy HH:mm') : '—'}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{d.processedAt ? format(new Date(d.processedAt), 'MMM d, yyyy') : '—'}</TableCell>
                  <TableCell className="text-right">
                    {d.status === 'pending' && (
                      <div className="flex gap-1 justify-end">
                        <Button size="sm" className="h-8 bg-green-600 hover:bg-green-700 text-white rounded-lg"
                          onClick={() => { setSelected(d); setAction('confirmed'); setAdminNote(""); }}
                          data-testid={`button-confirm-deposit-${d.id}`}>
                          <CheckCircle className="w-3.5 h-3.5 mr-1" /> Confirm
                        </Button>
                        <Button size="sm" variant="outline" className="h-8 border-destructive text-destructive hover:bg-destructive/10 rounded-lg"
                          onClick={() => { setSelected(d); setAction('declined'); setAdminNote(""); }}
                          data-testid={`button-decline-deposit-${d.id}`}>
                          <XCircle className="w-3.5 h-3.5 mr-1" /> Decline
                        </Button>
                      </div>
                    )}
                    {d.adminNote && d.status !== 'pending' && <span className="text-xs text-muted-foreground">{d.adminNote}</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Screenshot + Action Dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); setAction(null); }}}>
        <DialogContent className="bg-card border-border max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {action ? (action === 'confirmed' ? '✓ Confirm Deposit' : '✗ Decline Deposit') : 'Deposit Screenshot'}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 pt-2">
              <div className="glass-morphism rounded-xl p-4 space-y-1">
                <p className="text-sm text-muted-foreground">User: <span className="text-foreground font-medium">{selected.user?.username}</span></p>
                <p className="text-sm text-muted-foreground">Amount: <span className="text-primary font-bold">{formatPHP(selected.amount)}</span></p>
              </div>

              {selected.screenshotData && (
                <div className="rounded-xl overflow-hidden border border-border">
                  <img
                    src={`data:${selected.screenshotMime || 'image/jpeg'};base64,${selected.screenshotData}`}
                    alt="Payment screenshot"
                    className="w-full max-h-80 object-contain bg-black"
                  />
                </div>
              )}

              {action && (
                <>
                  {action === 'confirmed' && <p className="text-sm text-yellow-400">The user's wallet will be credited {formatPHP(selected.amount)}.</p>}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Admin Note (optional)</label>
                    <Textarea className="bg-background" placeholder="Reason or note..." value={adminNote} onChange={e => setAdminNote(e.target.value)} />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => { setSelected(null); setAction(null); }}>Cancel</Button>
                    <Button
                      className={`flex-1 ${action === 'confirmed' ? 'bg-green-600 hover:bg-green-700' : 'bg-destructive hover:bg-destructive/90'}`}
                      disabled={processMutation.isPending}
                      onClick={() => processMutation.mutate({ id: selected.id, status: action, adminNote })}
                      data-testid="button-confirm-action"
                    >
                      {action === 'confirmed' ? 'Confirm & Credit Wallet' : 'Decline Deposit'}
                    </Button>
                  </div>
                </>
              )}

              {!action && selected.status === 'pending' && (
                <div className="flex gap-2">
                  <Button className="flex-1 bg-green-600 hover:bg-green-700" onClick={() => setAction('confirmed')} data-testid="button-set-confirm">
                    <CheckCircle className="w-4 h-4 mr-2" /> Confirm
                  </Button>
                  <Button variant="outline" className="flex-1 border-destructive text-destructive hover:bg-destructive/10" onClick={() => setAction('declined')} data-testid="button-set-decline">
                    <XCircle className="w-4 h-4 mr-2" /> Decline
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
