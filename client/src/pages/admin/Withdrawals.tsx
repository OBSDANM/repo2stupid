import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Send, CheckCircle2, XCircle, Clock, Banknote } from "lucide-react";
import { format } from "date-fns";

const STATUS_CONFIG: Record<string, { label: string; icon: any; cls: string }> = {
  pending: { label: "Pending", icon: Clock, cls: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  sent: { label: "Sent", icon: Send, cls: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  completed: { label: "Completed", icon: CheckCircle2, cls: "bg-green-500/20 text-green-400 border-green-500/30" },
  rejected: { label: "Rejected", icon: XCircle, cls: "bg-destructive/20 text-destructive border-destructive/30" },
};

export default function AdminWithdrawals() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [selected, setSelected] = useState<any>(null);
  const [nextStatus, setNextStatus] = useState<string>("");
  const [adminNote, setAdminNote] = useState("");

  const { data: withdrawals, isLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/withdrawals'],
    queryFn: async () => {
      const r = await fetch('/api/admin/withdrawals', { credentials: 'include' });
      if (!r.ok) throw new Error("Failed to load withdrawal requests");
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    },
    refetchInterval: 15000,
  });

  const processMutation = useMutation({
    mutationFn: async ({ id, status, adminNote }: any) => {
      const res = await fetch(`/api/admin/withdrawals/${id}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, adminNote }),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/admin/withdrawals'] });
      toast({ title: "Withdrawal status updated" });
      setSelected(null); setNextStatus(""); setAdminNote("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
  });

  const pending = withdrawals?.filter((w: any) => w.status === 'pending') || [];
  const totalSent = withdrawals?.filter((w: any) => ['sent', 'completed'].includes(w.status))
    .reduce((s: number, w: any) => s + w.amount, 0) || 0;

  const openAction = (w: any, status: string) => {
    setSelected(w); setNextStatus(status); setAdminNote("");
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">Vendor Withdrawals</h1>
          <p className="text-muted-foreground">Process GCash/Maya payout requests from vendors.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-morphism p-5 rounded-2xl">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Pending</p>
            <p className="text-2xl font-bold text-yellow-400">{pending.length}</p>
          </div>
          <div className="glass-morphism p-5 rounded-2xl">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Total Paid Out</p>
            <p className="text-2xl font-bold text-green-400">{formatPHP(totalSent)}</p>
          </div>
          <div className="glass-morphism p-5 rounded-2xl">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">All Requests</p>
            <p className="text-2xl font-bold">{withdrawals?.length || 0}</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>Vendor</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : !withdrawals?.length ? (
                <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground"><Banknote className="w-10 h-10 mx-auto mb-3 text-muted-foreground" /><p>No withdrawal requests yet.</p></TableCell></TableRow>
              ) : withdrawals.map((w: any) => {
                const cfg = STATUS_CONFIG[w.status] || STATUS_CONFIG.pending;
                const Icon = cfg.icon;
                return (
                  <TableRow key={w.id} className="border-border" data-testid={`row-withdrawal-${w.id}`}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{w.vendor?.shopName}</p>
                        <p className="text-xs text-muted-foreground">{w.vendor?.user?.username}</p>
                      </div>
                    </TableCell>
                    <TableCell className="font-bold text-primary">{formatPHP(w.amount)}</TableCell>
                    <TableCell>
                      <span className="uppercase font-medium text-sm">{w.method || '—'}</span>
                    </TableCell>
                    <TableCell className="text-sm">{w.phoneNumber || '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`${cfg.cls} flex items-center gap-1 w-fit`}>
                        <Icon className="w-3 h-3" /> {cfg.label}
                      </Badge>
                      {w.adminNote && <p className="text-xs text-muted-foreground mt-1 max-w-[150px] truncate">{w.adminNote}</p>}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {w.createdAt ? format(new Date(w.createdAt), 'MMM d, yyyy') : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end flex-wrap">
                        {w.status === 'pending' && (
                          <>
                            <Button size="sm" className="h-8 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs"
                              onClick={() => openAction(w, 'sent')} data-testid={`button-mark-sent-${w.id}`}>
                              <Send className="w-3 h-3 mr-1" /> Mark Sent
                            </Button>
                            <Button size="sm" variant="outline" className="h-8 border-destructive text-destructive hover:bg-destructive/10 rounded-lg text-xs"
                              onClick={() => openAction(w, 'rejected')} data-testid={`button-reject-${w.id}`}>
                              <XCircle className="w-3 h-3 mr-1" /> Reject
                            </Button>
                          </>
                        )}
                        {w.status === 'sent' && (
                          <Button size="sm" className="h-8 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs"
                            onClick={() => openAction(w, 'completed')} data-testid={`button-mark-completed-${w.id}`}>
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Mark Completed
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Action Dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) { setSelected(null); setNextStatus(""); }}}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle>
              {nextStatus === 'sent' && 'Mark as Sent'}
              {nextStatus === 'completed' && 'Mark as Completed'}
              {nextStatus === 'rejected' && 'Reject Withdrawal'}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 pt-2">
              <div className="glass-morphism rounded-xl p-4 space-y-1 text-sm">
                <p>Vendor: <span className="font-medium">{selected.vendor?.shopName}</span></p>
                <p>Amount: <span className="text-primary font-bold">{formatPHP(selected.amount)}</span></p>
                <p>Method: <span className="font-medium uppercase">{selected.method || 'GCash'}</span> → {selected.phoneNumber}</p>
              </div>
              {nextStatus === 'sent' && (
                <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl text-blue-400 text-sm">
                  Marking as "Sent" will deduct {formatPHP(selected.amount)} from the vendor's available balance.
                </div>
              )}
              {nextStatus === 'rejected' && (
                <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-xl text-destructive text-sm">
                  Rejecting will not deduct from the vendor's balance. They can resubmit.
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium">Admin Note (optional)</label>
                <Textarea className="bg-background" placeholder="e.g. GCash reference number, reason for rejection..." value={adminNote} onChange={e => setAdminNote(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => { setSelected(null); setNextStatus(""); }}>Cancel</Button>
                <Button
                  className={`flex-1 ${nextStatus === 'rejected' ? 'bg-destructive hover:bg-destructive/90' : nextStatus === 'sent' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-green-600 hover:bg-green-700'}`}
                  disabled={processMutation.isPending}
                  onClick={() => processMutation.mutate({ id: selected.id, status: nextStatus, adminNote })}
                  data-testid="button-confirm-action"
                >
                  {processMutation.isPending ? "Processing..." : nextStatus === 'sent' ? 'Mark as Sent' : nextStatus === 'completed' ? 'Mark as Completed' : 'Reject'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
