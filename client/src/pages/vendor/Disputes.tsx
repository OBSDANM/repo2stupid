import { useState, useRef, useEffect } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, MessageSquare, Send } from "lucide-react";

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
      <div className="h-64 overflow-y-auto p-4 space-y-3">
        {messages?.length === 0 && <p className="text-center text-sm text-muted-foreground py-4">No messages yet.</p>}
        {messages?.map((m: any) => (
          <div key={m.id} className={`flex gap-3 ${m.userId === user?.id ? 'flex-row-reverse' : ''}`}>
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${ROLE_COLORS[m.senderRole] || 'bg-secondary'}`}>
              {m.senderRole[0].toUpperCase()}
            </div>
            <div className={`max-w-[75%] px-3 py-2 rounded-xl text-sm ${m.userId === user?.id ? 'bg-primary/20' : 'bg-secondary/70'}`}>
              <p className="text-[10px] text-muted-foreground mb-1 font-medium">{m.user?.username} · {m.senderRole}</p>
              <p>{m.message}</p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      {canSend ? (
        <div className="p-3 border-t border-border flex gap-2">
          <Input className="bg-background flex-1 h-9" placeholder="Type a message..." value={msg} onChange={e => setMsg(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} />
          <Button size="sm" className="h-9 px-3" onClick={() => { if (msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}} disabled={sendMsg.isPending}>
            <Send className="w-3.5 h-3.5" />
          </Button>
        </div>
      ) : (
        <p className="text-center text-xs text-muted-foreground p-3 border-t border-border">Dispute is {status}. Chat is closed.</p>
      )}
    </div>
  );
}

export default function VendorDisputes() {
  const { data: disputes, isLoading } = useQuery<any[]>({
    queryKey: ['/api/vendor/disputes'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/disputes', { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    }
  });

  const [selectedDispute, setSelectedDispute] = useState<any>(null);

  return (
    <VendorLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <AlertTriangle className="w-7 h-7" /> Disputes
          </h1>
          <p className="text-muted-foreground">Disputes related to your orders. You can respond to open disputes.</p>
        </div>

        {isLoading ? (
          <div className="space-y-4">{[1,2].map(i => <div key={i} className="h-20 bg-card rounded-xl animate-pulse border border-border" />)}</div>
        ) : disputes?.length === 0 ? (
          <div className="py-20 text-center border border-dashed border-border rounded-2xl">
            <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No disputes on your orders.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {disputes?.map((dispute: any) => (
              <div key={dispute.id} className="bg-card border border-border rounded-xl p-5" data-testid={`card-dispute-${dispute.id}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="font-bold mb-1">{dispute.title}</p>
                    <p className="text-sm text-muted-foreground mb-2">{dispute.description}</p>
                    <p className="text-xs text-muted-foreground">From: {dispute.user?.username} · {dispute.orderId ? `Order #${dispute.orderId}` : 'No order'}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge variant="outline" className={STATUS_COLORS[dispute.status] || ""}>{dispute.status.replace('_', ' ')}</Badge>
                    <Button size="sm" variant="outline" className="rounded-lg" onClick={() => setSelectedDispute(dispute)}>
                      <MessageSquare className="w-3.5 h-3.5 mr-1.5" /> View Chat
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <Dialog open={!!selectedDispute} onOpenChange={open => !open && setSelectedDispute(null)}>
          <DialogContent className="bg-card border-border max-w-xl">
            <DialogHeader><DialogTitle>{selectedDispute?.title}</DialogTitle></DialogHeader>
            {selectedDispute && (
              <div className="space-y-3 pt-2">
                <div className="bg-secondary/50 border border-border rounded-lg p-3">
                  <p className="text-sm text-muted-foreground">{selectedDispute.description}</p>
                </div>
                <DisputeMessages disputeId={selectedDispute.id} status={selectedDispute.status} />
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </VendorLayout>
  );
}
