import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";
import { Send, MessageSquare, ChevronRight, ChevronLeft, MoreHorizontal, Trash2, VolumeX, Volume2, ShieldAlert } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type ChatMessage = {
  id: number;
  userId: number;
  message: string;
  createdAt: string;
  user: { id: number; username: string; role: string; chatMuted: boolean };
};

const AVATAR_COLORS = [
  "bg-rose-500", "bg-orange-500", "bg-amber-500", "bg-green-500",
  "bg-teal-500", "bg-cyan-500", "bg-blue-500", "bg-indigo-500",
  "bg-violet-500", "bg-pink-500",
];

function getAvatarColor(userId: number) {
  return AVATAR_COLORS[userId % AVATAR_COLORS.length];
}

function RoleBadge({ role }: { role: string }) {
  if (role === "admin") return <span className="text-[8px] font-bold uppercase bg-red-500/20 text-red-400 rounded px-1 py-0.5 ml-1">Admin</span>;
  if (role === "vendor") return <span className="text-[8px] font-bold uppercase bg-amber-500/20 text-amber-400 rounded px-1 py-0.5 ml-1">Vendor</span>;
  return null;
}

export function CommunityChat() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isAdmin = user?.role === "admin";

  const { data: messages = [] } = useQuery<ChatMessage[]>({
    queryKey: ["/api/community/chat"],
    queryFn: async () => {
      const res = await fetch("/api/community/chat");
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 4000,
    staleTime: 3000,
  });

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => { scrollToBottom("smooth"); }, [messages, scrollToBottom]);
  useEffect(() => {
    if (open) { scrollToBottom("instant"); setTimeout(() => inputRef.current?.focus(), 150); }
  }, [open, scrollToBottom]);

  const startCooldown = (seconds: number) => {
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    setCooldown(seconds);
    cooldownRef.current = setInterval(() => {
      setCooldown(s => {
        if (s <= 1) { clearInterval(cooldownRef.current!); return 0; }
        return s - 1;
      });
    }, 1000);
  };

  useEffect(() => () => { if (cooldownRef.current) clearInterval(cooldownRef.current); }, []);

  const sendMsg = useMutation({
    mutationFn: (message: string) =>
      apiRequest("POST", "/api/community/chat", { message }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/community/chat"] });
    },
    onError: async (err: any) => {
      let message = "An error occurred";
      let retryAfter: number | undefined;
      try {
        const body = typeof err?.body === "string" ? JSON.parse(err.body) : err?.body;
        message = body?.message ?? message;
        retryAfter = body?.retryAfter;
      } catch {}
      if (retryAfter) {
        startCooldown(retryAfter);
      } else {
        toast({ title: "Can't send message", description: message, variant: "destructive" });
      }
    },
  });

  const clearChat = useMutation({
    mutationFn: () => apiRequest("DELETE", "/api/admin/community/clear"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/community/chat"] });
      toast({ title: "Chat cleared", description: "All messages have been deleted." });
    },
  });

  const deleteMsg = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/admin/community/messages/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/community/chat"] }); setMenuOpen(null); },
  });

  const muteUser = useMutation({
    mutationFn: ({ userId, muted }: { userId: number; muted: boolean }) =>
      apiRequest("POST", "/api/admin/community/mute", { userId, muted }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["/api/community/chat"] });
      setMenuOpen(null);
      toast({ title: vars.muted ? "User muted" : "User unmuted", description: vars.muted ? "User can no longer send messages." : "User can send messages again." });
    },
  });

  const handleSend = () => {
    const trimmed = msg.trim();
    if (!trimmed || sendMsg.isPending || cooldown > 0) return;

    if (isAdmin && trimmed === "/clearchats") {
      clearChat.mutate();
      setMsg("");
      return;
    }

    sendMsg.mutate(trimmed);
    setMsg("");
    if (!isAdmin) startCooldown(10);
  };

  const currentUserMuted = messages.find(m => m.userId === user?.id)?.user?.chatMuted ?? false;
  const hasMinBalance = !user ? false : (user.role !== "user" || user.walletBalance >= 500);

  const closeMenu = useCallback(() => setMenuOpen(null), []);

  useEffect(() => {
    if (menuOpen !== null) {
      const handler = (e: MouseEvent) => {
        if (!(e.target as HTMLElement).closest("[data-menu]")) closeMenu();
      };
      document.addEventListener("mousedown", handler);
      return () => document.removeEventListener("mousedown", handler);
    }
  }, [menuOpen, closeMenu]);

  return (
    <>
      <button
        onClick={() => setOpen(o => !o)}
        data-testid="button-toggle-community-chat"
        className="fixed top-1/2 -translate-y-1/2 right-0 z-50 flex flex-col items-center gap-1 bg-primary text-primary-foreground rounded-l-xl px-2 py-4 shadow-xl hover:brightness-110 transition-all duration-200"
        aria-label={open ? "Close community chat" : "Open community chat"}
      >
        <MessageSquare className="w-4 h-4 shrink-0" />
        <span className="text-[9px] font-bold uppercase tracking-widest hidden sm:block" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}>Chat</span>
        {open ? <ChevronRight className="w-3 h-3 shrink-0" /> : <ChevronLeft className="w-3 h-3 shrink-0" />}
      </button>

      {open && <div className="fixed inset-0 bg-black/30 z-30 sm:hidden" onClick={() => setOpen(false)} />}

      <div
        className={`fixed z-40 flex flex-col bg-card border-l border-border shadow-2xl transition-transform duration-300 ease-in-out right-0 bottom-0 top-[80px] w-full sm:w-[300px] ${open ? "translate-x-0" : "translate-x-full"}`}
        data-testid="panel-community-chat"
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-primary/5 shrink-0">
          <MessageSquare className="w-4 h-4 text-primary shrink-0" />
          <span className="font-semibold text-sm flex-1">Community Chat</span>
          <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">{messages.length}</span>
          <button onClick={() => setOpen(false)} className="sm:hidden ml-1 text-muted-foreground hover:text-foreground transition-colors" aria-label="Close">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div ref={messagesRef} className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full gap-2 text-center py-10">
              <MessageSquare className="w-8 h-8 text-muted-foreground opacity-20" />
              <p className="text-xs text-muted-foreground">No messages yet. Be the first to say hi!</p>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className="flex gap-2 items-start group" data-testid={`message-community-${m.id}`}>
              <div className={`w-6 h-6 rounded-full ${getAvatarColor(m.userId)} flex items-center justify-center text-white text-[10px] font-bold shrink-0 mt-0.5`}>
                {m.user.username.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="bg-secondary/50 rounded-xl rounded-tl-sm px-3 py-2">
                  <div className="flex items-center gap-1 flex-wrap mb-0.5">
                    <span className="font-semibold text-[11px] text-primary leading-none">{m.user.username}</span>
                    <RoleBadge role={m.user.role} />
                    {m.user.chatMuted && <span className="text-[8px] font-bold uppercase bg-zinc-500/20 text-zinc-400 rounded px-1 py-0.5">Muted</span>}
                  </div>
                  <p className="text-[11px] text-foreground/90 break-words leading-relaxed">{m.message}</p>
                </div>
                <p className="text-[9px] text-muted-foreground mt-0.5 px-1">
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
              {isAdmin && (
                <div className="relative shrink-0" data-menu>
                  <button
                    onClick={() => setMenuOpen(menuOpen === m.id ? null : m.id)}
                    className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary opacity-0 group-hover:opacity-100 transition-all mt-0.5"
                    data-testid={`button-message-menu-${m.id}`}
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                  {menuOpen === m.id && (
                    <div className="absolute right-0 top-7 z-50 bg-card border border-border rounded-xl shadow-xl min-w-[160px] py-1 animate-in fade-in slide-in-from-top-1 duration-150" data-menu>
                      <button onClick={() => deleteMsg.mutate(m.id)} className="flex items-center gap-2 w-full px-3 py-2 text-xs text-destructive hover:bg-destructive/10 transition-colors" data-testid={`button-delete-message-${m.id}`}>
                        <Trash2 className="w-3.5 h-3.5" /> Delete Message
                      </button>
                      {m.user.chatMuted ? (
                        <button onClick={() => muteUser.mutate({ userId: m.userId, muted: false })} className="flex items-center gap-2 w-full px-3 py-2 text-xs text-green-500 hover:bg-green-500/10 transition-colors" data-testid={`button-unmute-user-${m.userId}`}>
                          <Volume2 className="w-3.5 h-3.5" /> Unmute {m.user.username}
                        </button>
                      ) : (
                        <button onClick={() => muteUser.mutate({ userId: m.userId, muted: true })} className="flex items-center gap-2 w-full px-3 py-2 text-xs text-amber-500 hover:bg-amber-500/10 transition-colors" data-testid={`button-mute-user-${m.userId}`}>
                          <VolumeX className="w-3.5 h-3.5" /> Mute {m.user.username}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-border shrink-0">
          {!user ? (
            <p className="text-xs text-muted-foreground text-center py-1" data-testid="text-chat-login-prompt">Please log in to send a message</p>
          ) : currentUserMuted ? (
            <div className="flex items-center gap-2 text-xs text-amber-500 justify-center py-1" data-testid="text-chat-muted">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> You have been muted by an admin.
            </div>
          ) : !hasMinBalance ? (
            <div className="text-center" data-testid="text-chat-balance-required">
              <p className="text-xs text-muted-foreground mb-2">Requires $5.00 minimum balance</p>
              <div className="flex gap-2">
                <Input className="h-9 text-xs flex-1 bg-background" placeholder="Deposit $5+ to unlock chat..." disabled data-testid="input-community-chat-locked" />
                <button disabled className="h-9 w-9 rounded-md bg-primary/40 text-primary-foreground flex items-center justify-center shrink-0 cursor-not-allowed"><Send className="w-4 h-4" /></button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {isAdmin && (
                <p className="text-[9px] text-muted-foreground text-center">Type <span className="font-mono bg-secondary px-1 rounded">/clearchats</span> to clear all messages</p>
              )}
              <div className="flex gap-2">
                <Input
                  ref={inputRef}
                  className="h-9 text-xs flex-1 bg-background"
                  placeholder={cooldown > 0 ? `Wait ${cooldown}s...` : "Say something..."}
                  value={msg}
                  onChange={e => setMsg(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") handleSend(); }}
                  maxLength={500}
                  disabled={cooldown > 0}
                  data-testid="input-community-chat"
                />
                <button
                  onClick={handleSend}
                  disabled={sendMsg.isPending || !msg.trim() || cooldown > 0}
                  className="h-9 w-9 rounded-md bg-primary text-primary-foreground flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0 relative"
                  data-testid="button-send-community-chat"
                >
                  {cooldown > 0 ? (
                    <span className="text-[10px] font-bold">{cooldown}</span>
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
