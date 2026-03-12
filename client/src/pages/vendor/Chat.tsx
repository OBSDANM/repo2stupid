import { useState, useRef, useEffect } from "react";
import { VendorLayout } from "@/components/VendorLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, MessageSquare, ShieldCheck } from "lucide-react";

export default function VendorChat() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [msg, setMsg] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: messages } = useQuery<any[]>({
    queryKey: ['/api/vendor/chat'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/chat', { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    refetchInterval: 5000,
  });

  const sendMsg = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch('/api/vendor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        credentials: 'include'
      });
      if (!res.ok) throw new Error("Failed to send");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/api/vendor/chat'] })
  });

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  return (
    <VendorLayout>
      <div className="p-8 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <MessageSquare className="w-7 h-7" /> Chat with Admin
          </h1>
          <p className="text-muted-foreground">Direct communication channel with the platform admin team.</p>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden flex flex-col h-[calc(100vh-22rem)]">
          <div className="bg-secondary/50 px-5 py-4 border-b border-border flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-primary" />
            <span className="font-medium">Admin Support</span>
            <span className="ml-auto text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded-full">Online</span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0">
            {messages?.length === 0 && (
              <div className="text-center py-12">
                <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-40" />
                <p className="text-muted-foreground text-sm">No messages yet. Send a message to get in touch with the admin team.</p>
              </div>
            )}
            {messages?.map((m: any) => (
              <div key={m.id} className={`flex gap-3 ${m.senderRole === 'vendor' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${m.senderRole === 'admin' ? 'bg-primary/20 text-primary' : 'bg-blue-500/20 text-blue-400'}`}>
                  {m.senderRole === 'admin' ? 'A' : 'V'}
                </div>
                <div className={`max-w-[75%] ${m.senderRole === 'vendor' ? 'items-end' : 'items-start'} flex flex-col`}>
                  <div className={`px-4 py-2.5 rounded-2xl text-sm ${m.senderRole === 'vendor' ? 'bg-primary/15 rounded-tr-sm' : 'bg-secondary/70 rounded-tl-sm'}`}>
                    {m.message}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 px-1">{m.user?.username} · {new Date(m.createdAt).toLocaleTimeString()}</p>
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="p-4 border-t border-border flex gap-2">
            <Input
              className="bg-background flex-1"
              placeholder="Type a message to admin..."
              value={msg}
              onChange={e => setMsg(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}}
              data-testid="input-vendor-chat"
            />
            <Button
              className="px-4"
              onClick={() => { if (msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); }}}
              disabled={sendMsg.isPending}
              data-testid="button-send-vendor-chat"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </VendorLayout>
  );
}
