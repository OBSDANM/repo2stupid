import { useState, useRef, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, MessageSquare, Search, Store } from "lucide-react";

function timeAgo(date: string) {
  const now = Date.now();
  const diff = now - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(date).toLocaleDateString();
}

function VendorAvatar({ vendor }: { vendor: any }) {
  const initials = vendor.shopName?.slice(0, 2).toUpperCase() || "V";
  if (vendor.logoUrl) {
    return (
      <img
        src={vendor.logoUrl}
        alt={vendor.shopName}
        className="w-full h-full object-cover rounded-full"
      />
    );
  }
  return <span className="text-xs font-bold text-primary">{initials}</span>;
}

function ChatWindow({ vendorId, vendorName, vendorLogoUrl }: { vendorId: number; vendorName: string; vendorLogoUrl?: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [msg, setMsg] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: messages } = useQuery<any[]>({
    queryKey: ['/api/admin/vendor-chat', vendorId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/vendor-chat/${vendorId}`, { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 4000,
  });

  const sendMsg = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch(`/api/admin/vendor-chat/${vendorId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        credentials: 'include'
      });
      if (!res.ok) throw new Error("Failed to send");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/admin/vendor-chat', vendorId] });
      qc.invalidateQueries({ queryKey: ['/api/admin/vendor-chat-previews'] });
    }
  });

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const initials = vendorName?.slice(0, 2).toUpperCase() || "V";

  return (
    <div className="flex flex-col h-full">
      <div className="bg-secondary/40 px-5 py-3.5 border-b border-border flex items-center gap-3 shrink-0">
        <div className="w-9 h-9 rounded-full bg-primary/10 border border-border flex items-center justify-center overflow-hidden shrink-0">
          {vendorLogoUrl ? (
            <img src={vendorLogoUrl} className="w-full h-full object-cover" />
          ) : (
            <span className="text-xs font-bold text-primary">{initials}</span>
          )}
        </div>
        <div>
          <p className="font-semibold text-sm leading-tight">{vendorName}</p>
          <p className="text-[11px] text-muted-foreground">Vendor</p>
        </div>
        <span className="text-xs text-muted-foreground ml-auto">{messages?.length || 0} messages</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        {(!messages || messages.length === 0) && (
          <p className="text-center text-sm text-muted-foreground py-8">No messages yet. Start the conversation.</p>
        )}
        {messages?.map((m: any) => {
          const isAdmin = m.senderRole === 'admin';
          return (
            <div key={m.id} className={`flex gap-2.5 ${isAdmin ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 overflow-hidden ${isAdmin ? 'bg-primary/20 text-primary' : 'bg-blue-500/15 text-blue-400'}`}>
                {isAdmin ? (
                  <span>{user?.username?.slice(0, 2).toUpperCase() || 'AD'}</span>
                ) : vendorLogoUrl ? (
                  <img src={vendorLogoUrl} className="w-full h-full object-cover rounded-full" />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <div className={`max-w-[72%] ${isAdmin ? 'items-end' : 'items-start'} flex flex-col`}>
                <div className={`px-3 py-2 rounded-2xl text-sm ${isAdmin ? 'bg-primary/15 rounded-tr-sm' : 'bg-secondary/80 rounded-tl-sm'}`}>
                  <p className="leading-snug">{m.message}</p>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1 px-1">
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 border-t border-border flex gap-2 shrink-0">
        <Input
          className="bg-background flex-1"
          placeholder={`Message ${vendorName}...`}
          value={msg}
          onChange={e => setMsg(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && msg.trim()) {
              sendMsg.mutate(msg.trim());
              setMsg("");
            }
          }}
          data-testid="input-admin-chat"
        />
        <Button
          className="px-3 shrink-0"
          onClick={() => { if (msg.trim()) { sendMsg.mutate(msg.trim()); setMsg(""); } }}
          disabled={sendMsg.isPending || !msg.trim()}
          data-testid="button-send-admin-chat"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

export default function AdminVendorChat() {
  const [selectedVendorId, setSelectedVendorId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const { data: vendors, isLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/vendor-chat-previews'],
    queryFn: async () => {
      const res = await fetch('/api/admin/vendor-chat-previews', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 5000,
  });

  const filtered = (vendors || []).filter(v => {
    const q = search.toLowerCase();
    return !q || v.shopName?.toLowerCase().includes(q) || v.user?.username?.toLowerCase().includes(q);
  });

  const selectedVendor = (vendors || []).find(v => v.id === selectedVendorId);

  return (
    <AdminLayout>
      <div className="p-4 sm:p-8 max-w-7xl mx-auto h-[calc(100vh-4rem)]">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-2xl sm:text-3xl font-display font-bold flex items-center gap-3">
            <MessageSquare className="w-6 h-6 sm:w-7 sm:h-7" /> Vendor Chat
          </h1>
          <p className="text-muted-foreground text-sm">Communicate directly with vendors.</p>
        </div>

        <div className="flex gap-0 h-[calc(100%-4.5rem)] bg-card border border-border rounded-xl overflow-hidden">
          {/* Sidebar */}
          <div className="w-64 sm:w-72 border-r border-border flex flex-col shrink-0">
            {/* Search */}
            <div className="p-3 border-b border-border shrink-0">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  className="pl-8 h-8 text-xs bg-background"
                  placeholder="Search vendors..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  data-testid="input-vendor-search"
                />
              </div>
            </div>

            {/* Vendor list */}
            <div className="flex-1 overflow-y-auto">
              {isLoading && (
                <p className="text-center text-xs text-muted-foreground p-4">Loading...</p>
              )}
              {!isLoading && filtered.length === 0 && (
                <p className="text-center text-xs text-muted-foreground p-4">
                  {search ? "No vendors match your search." : "No active vendors yet."}
                </p>
              )}
              {filtered.map(vendor => {
                const isSelected = selectedVendorId === vendor.id;
                const lastMsg = vendor.lastMessage;
                const initials = vendor.shopName?.slice(0, 2).toUpperCase() || "V";
                return (
                  <button
                    key={vendor.id}
                    onClick={() => setSelectedVendorId(vendor.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 border-b border-border/50 transition-colors text-left ${isSelected ? 'bg-primary/10' : 'hover:bg-secondary/50'}`}
                    data-testid={`vendor-chat-item-${vendor.id}`}
                  >
                    {/* Avatar circle */}
                    <div className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 overflow-hidden ${isSelected ? 'border-primary/40 bg-primary/10' : 'border-border bg-secondary'}`}>
                      {vendor.logoUrl ? (
                        <img src={vendor.logoUrl} className="w-full h-full object-cover" alt={vendor.shopName} />
                      ) : (
                        <span className={`text-xs font-bold ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}>{initials}</span>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className={`text-sm font-medium truncate ${isSelected ? 'text-primary' : ''}`}>{vendor.shopName}</p>
                        {lastMsg && (
                          <span className="text-[10px] text-muted-foreground shrink-0">{timeAgo(lastMsg.createdAt)}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <p className="text-[11px] text-muted-foreground truncate">
                          {lastMsg
                            ? `${lastMsg.senderRole === 'admin' ? 'You: ' : ''}${lastMsg.message}`
                            : `@${vendor.user?.username}`}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chat area */}
          <div className="flex-1 flex flex-col min-w-0">
            {selectedVendorId && selectedVendor ? (
              <ChatWindow
                vendorId={selectedVendorId}
                vendorName={selectedVendor.shopName}
                vendorLogoUrl={selectedVendor.logoUrl}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center text-center p-8">
                <div>
                  <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-30" />
                  <p className="text-muted-foreground font-medium">Select a vendor to start chatting</p>
                  <p className="text-xs text-muted-foreground mt-1 opacity-70">Conversations are sorted by latest message</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
