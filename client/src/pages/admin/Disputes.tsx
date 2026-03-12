import { useState, useRef, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAdminDisputes, useAdminUpdateDispute } from "@/hooks/use-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, MessageSquare, Send } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

const STATUS_COLORS: Record<string, string> = {
  open: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  in_review: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  resolved: "bg-green-500/20 text-green-400 border-green-500/30",
  closed: "bg-secondary text-muted-foreground border-border",
};

const ROLE_COLORS: Record<string, string> = {
  buyer: "bg-primary/10 text-primary",
  admin: "bg-purple-500/10 text-purple-400",
  vendor: "bg-blue-500/10 text-blue-400",
};

function DisputeMessages({ disputeId, status }: { disputeId: number; status: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [msg, setMsg] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: messages } = useQuery<any[]>({
    queryKey: ['/api/disputes', disputeId, 'messages'],
    queryFn: async () => {
      const res = await fetch(`/api/disputes/${disputeId}/messages`, { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 5000,
  });

  const sendMsg = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch(`/api/disputes/${disputeId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        credentials: 'include'
      });
      if (!res.ok) throw new Error("Failed to send");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/api/disputes', disputeId, 'messages'] })
  });

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const canSend = status === 'open' || status === 'in_review';

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <div className="bg-secondary/50 px-4 py-2.5 border-b border-border">
        <p className="text-sm font-medium flex items-center gap-2"><MessageSquare className="w-4 h-4" /> Chat Thread</p>
      </div>
      <div className="h-60 overflow-y-auto p-4 space-y-3">
        {messages?.length === 0 && <p className="text-center text-sm text-muted-foreground py-4">No messages yet. Start the conversation.</p>}
        {messages?.map((m: any) => (
          <div key={m.id} className={`flex gap-3 ${m.userId === user?.id ? 'flex-row-reverse' : ''}`}>
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${ROLE_COLORS[m.senderRole] || 'bg-secondary'}`}>
              {m.senderRole[0].toUpperCase()}
            </div>
            <div className={`max-w-[75%] px-3 py-2 rounded-xl text-sm ${m.userId === user?.id ? 'bg-primary/20 text-foreground' : 'bg-secondary/70 text-foreground'}`}>
              <p className="text-[10px] text-muted-foreground mb-1 font-medium">{m.user?.username} · {m.senderRole}</p>
              <p>{m.message}</p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      {canSend && (
        <div className="p-3 border-t border-border flex gap-2">
          <Input className="bg-background flex-1 h-9" placeholder="Type a message..." value={msg} onChange={e => setMsg(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} />
          <Button size="sm" className="h-9 px-3" onClick={() => { if (msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} disabled={sendMsg.isPending}>
            <Send className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}
      {!canSend && <p className="text-center text-xs text-muted-foreground p-3 border-t border-border">Dispute is {status}. Chat is closed.</p>}
    </div>
  );
}

export default function AdminDisputes() {
  const { data: disputes, isLoading } = useAdminDisputes();
  const updateDispute = useAdminUpdateDispute();
  const { toast } = useToast();

  const [selectedDispute, setSelectedDispute] = useState<any>(null);
  const [newStatus, setNewStatus] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const openDispute = (dispute: any) => {
    setSelectedDispute(dispute);
    setNewStatus(dispute.status);
    setAdminNote(dispute.adminNote || "");
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateDispute.mutateAsync({ id: selectedDispute.id, status: newStatus, adminNote });
      toast({ title: "Dispute updated" });
      setSelectedDispute((prev: any) => ({ ...prev, status: newStatus, adminNote }));
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const openCount = disputes?.filter(d => d.status === 'open').length || 0;

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              Disputes
              {openCount > 0 && (
                <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">{openCount} Open</Badge>
              )}
            </h1>
            <p className="text-muted-foreground">Review and resolve customer disputes.</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : disputes?.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  <AlertTriangle className="w-8 h-8 mx-auto mb-3 opacity-40" />
                  No disputes submitted yet.
                </TableCell></TableRow>
              ) : disputes?.map(dispute => (
                <TableRow key={dispute.id} className="border-border" data-testid={`row-dispute-${dispute.id}`}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{dispute.title}</p>
                      <p className="text-xs text-muted-foreground line-clamp-1">{dispute.description}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{(dispute as any).user?.username}</TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">
                    {dispute.orderId ? `#${dispute.orderId}` : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={STATUS_COLORS[dispute.status] || ""}>{dispute.status.replace('_', ' ')}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{new Date(dispute.createdAt!).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" className="rounded-lg" onClick={() => openDispute(dispute)} data-testid={`button-manage-dispute-${dispute.id}`}>
                      <MessageSquare className="w-3.5 h-3.5 mr-1.5" /> Manage
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent className="bg-card border-border max-w-2xl">
            <DialogHeader><DialogTitle>Manage Dispute — {selectedDispute?.title}</DialogTitle></DialogHeader>
            {selectedDispute && (
              <div className="space-y-4 pt-2">
                <div className="bg-secondary/50 p-4 rounded-xl border border-border space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-bold">{selectedDispute.title}</p>
                    <Badge variant="outline" className={STATUS_COLORS[selectedDispute.status] || ""}>{selectedDispute.status.replace('_', ' ')}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{selectedDispute.description}</p>
                  <p className="text-xs text-muted-foreground">Submitted by {selectedDispute.user?.username}</p>
                </div>

                <DisputeMessages disputeId={selectedDispute.id} status={selectedDispute.status} />

                <form onSubmit={handleSubmit} className="space-y-3 border-t border-border pt-4">
                  <p className="text-sm font-medium">Update Status & Note</p>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={newStatus} onChange={e => setNewStatus(e.target.value)}>
                    <option value="open">Open</option>
                    <option value="in_review">In Review</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                  <Input className="bg-background" placeholder="Add a note visible to the user..." value={adminNote} onChange={e => setAdminNote(e.target.value)} />
                  <Button type="submit" className="w-full" disabled={updateDispute.isPending}>Save Changes</Button>
                </form>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
