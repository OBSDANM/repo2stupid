import { useState } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Banknote, Clock, Send, CheckCircle, XCircle, PlusCircle } from "lucide-react";
import { format } from "date-fns";

const STATUS_CONFIG: Record<string, { label: string; icon: any; cls: string }> = {
  pending: { label: "Pending", icon: Clock, cls: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  sent: { label: "Sent", icon: Send, cls: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  completed: { label: "Completed", icon: CheckCircle, cls: "bg-green-500/20 text-green-400 border-green-500/30" },
  rejected: { label: "Rejected", icon: XCircle, cls: "bg-destructive/20 text-destructive border-destructive/30" },
};

export default function VendorWithdrawals() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"gcash" | "maya">("gcash");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [note, setNote] = useState("");

  const { data: vendorData } = useQuery<any>({
    queryKey: ['/api/vendor/dashboard'],
    queryFn: async () => { const r = await fetch('/api/vendor/dashboard', { credentials: 'include' }); return r.json(); },
  });

  const { data: withdrawals, isLoading } = useQuery<any[]>({
    queryKey: ['/api/vendor/withdrawals'],
    queryFn: async () => { const r = await fetch('/api/vendor/withdrawals', { credentials: 'include' }); return r.json(); },
  });

  const withdrawMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/vendor/withdrawals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.message); }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/vendor/withdrawals'] });
      toast({ title: "Withdrawal request submitted!" });
      setShowModal(false); setAmount(""); setPhoneNumber(""); setNote("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" })
  });

  const vendor = vendorData?.vendor;
  const walletBalance = vendor?.walletBalance || 0;
  const pendingBalance = vendor?.pendingBalance || 0;
  const amountCents = amount ? Math.round(parseFloat(amount) * 100) : 0;
  const withdrawalList = Array.isArray(withdrawals) ? withdrawals : [];
  const hasPendingRequest = withdrawalList.some((w: any) => w.status === 'pending');

  return (
    <VendorLayout>
      <div className="p-8 max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold">Withdrawals</h1>
            <p className="text-muted-foreground">Transfer your earnings to GCash or Maya.</p>
          </div>
          <Button
            onClick={() => setShowModal(true)}
            disabled={!!hasPendingRequest || walletBalance <= 0}
            data-testid="button-new-withdrawal"
            className="flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" /> New Request
          </Button>
        </div>

        {/* Balance Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="glass-morphism rounded-2xl p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Available Balance</p>
            <p className="text-3xl font-bold text-primary" data-testid="text-wallet-balance">{formatPHP(walletBalance)}</p>
            <p className="text-xs text-muted-foreground mt-1">Ready to withdraw</p>
          </div>
          <div className="glass-morphism rounded-2xl p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Pending Balance</p>
            <p className="text-3xl font-bold text-yellow-400" data-testid="text-pending-balance">{formatPHP(pendingBalance)}</p>
            <p className="text-xs text-muted-foreground mt-1">Awaiting buyer confirmation</p>
          </div>
        </div>

        {hasPendingRequest && (
          <div className="glass-morphism border border-yellow-500/30 rounded-xl p-4 text-yellow-400 text-sm">
            You have a pending withdrawal request. Wait for it to complete before submitting a new one.
          </div>
        )}

        {/* Transaction History */}
        <div className="glass-morphism rounded-2xl p-6 space-y-4">
          <h2 className="font-semibold">Withdrawal History</h2>
          {isLoading ? (
            <p className="text-muted-foreground text-sm">Loading...</p>
          ) : !withdrawalList.length ? (
            <div className="text-center py-12">
              <Banknote className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground">No withdrawal requests yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {withdrawalList.map((w: any) => {
                const cfg = STATUS_CONFIG[w.status] || STATUS_CONFIG.pending;
                const Icon = cfg.icon;
                return (
                  <div key={w.id} className="flex items-start justify-between p-4 rounded-xl bg-background/40 border border-white/5" data-testid={`row-withdrawal-${w.id}`}>
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                        <Banknote className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="font-bold">{formatPHP(w.amount)}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {(w.method || 'gcash').toUpperCase()} → {w.phoneNumber || '—'}
                        </p>
                        {w.note && <p className="text-xs text-muted-foreground">Note: {w.note}</p>}
                        {w.adminNote && <p className="text-xs text-muted-foreground mt-1 text-yellow-400/70">Admin note: {w.adminNote}</p>}
                        <p className="text-xs text-muted-foreground mt-1">{w.createdAt ? format(new Date(w.createdAt), 'MMM d, yyyy HH:mm') : ''}</p>
                      </div>
                    </div>
                    <Badge variant="outline" className={`${cfg.cls} flex items-center gap-1 shrink-0`}>
                      <Icon className="w-3 h-3" /> {cfg.label}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* New Withdrawal Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Banknote className="w-5 h-5" /> Request Withdrawal</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="glass-morphism rounded-xl p-4 text-sm">
              Available: <span className="font-bold text-primary">{formatPHP(walletBalance)}</span>
              <span className="text-muted-foreground ml-2 text-xs">(Pending: {formatPHP(pendingBalance)} — not yet withdrawable)</span>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Withdrawal Method</label>
              <Select value={method} onValueChange={(v: any) => setMethod(v)}>
                <SelectTrigger className="bg-background" data-testid="select-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gcash">GCash</SelectItem>
                  <SelectItem value="maya">Maya</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Mobile Number</label>
              <Input className="bg-background" placeholder="09XXXXXXXXX" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} data-testid="input-phone-number" />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Amount (USD)</label>
              <Input type="number" step="0.01" min="1" className="bg-background" placeholder="e.g. 500" value={amount} onChange={e => setAmount(e.target.value)} data-testid="input-amount" />
              {amountCents > walletBalance && <p className="text-xs text-destructive">Exceeds available balance</p>}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Note (optional)</label>
              <Textarea className="bg-background" placeholder="Optional note..." value={note} onChange={e => setNote(e.target.value)} />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button
                className="flex-1"
                disabled={withdrawMutation.isPending || amountCents <= 0 || amountCents > walletBalance || !phoneNumber}
                onClick={() => withdrawMutation.mutate({ amount: amountCents, method, phoneNumber, note })}
                data-testid="button-submit-withdrawal"
              >
                {withdrawMutation.isPending ? "Submitting..." : "Submit Request"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </VendorLayout>
  );
}
