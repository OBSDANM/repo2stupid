import { useEffect, useRef, useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

type AdminCounts = {
  orders: number;
  disputes: number;
  vendorApps: number;
  deposits: number;
  withdrawals: number;
  chat: number;
};

type VendorCounts = {
  orders: number;
  disputes: number;
  chat: number;
};

const SEEN_KEY_PREFIX = "notif-seen-";
const PREV_KEY_PREFIX = "notif-prev-";
const MUTE_KEY = "notif-sound-muted";

function loadSeen(role: string): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY_PREFIX + role) || "{}"); } catch { return {}; }
}
function saveSeen(role: string, data: Record<string, number>) {
  localStorage.setItem(SEEN_KEY_PREFIX + role, JSON.stringify(data));
}
function getPrev(role: string): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(PREV_KEY_PREFIX + role) || "{}"); } catch { return {}; }
}
function setPrev(role: string, data: Record<string, number>) {
  localStorage.setItem(PREV_KEY_PREFIX + role, JSON.stringify(data));
}

function isSoundMuted(): boolean {
  return localStorage.getItem(MUTE_KEY) === "true";
}

function playPing() {
  if (isSoundMuted()) return;
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
    osc.onended = () => ctx.close();
  } catch {}
}

const TOPIC_LABELS: Record<string, string> = {
  orders: "New Order",
  disputes: "New Dispute",
  vendorApps: "New Vendor Application",
  deposits: "New Deposit Request",
  withdrawals: "New Withdrawal Request",
  chat: "New Chat Message",
};

function effective(raw: number, seen: number) {
  return Math.max(0, raw - seen);
}

export function useSoundMute() {
  const [muted, setMuted] = useState(() => isSoundMuted());
  const toggle = useCallback(() => {
    setMuted(prev => {
      const next = !prev;
      localStorage.setItem(MUTE_KEY, String(next));
      return next;
    });
  }, []);
  return { muted, toggle };
}

export function useAdminNotifications() {
  const { toast } = useToast();
  const firedRef = useRef<Set<string>>(new Set());
  const [seen, setSeen] = useState<Record<string, number>>(() => loadSeen('admin'));
  const { muted, toggle: toggleMute } = useSoundMute();

  const { data: rawCounts } = useQuery<AdminCounts>({
    queryKey: ['/api/admin/notification-counts'],
    queryFn: async () => {
      const res = await fetch('/api/admin/notification-counts', { credentials: 'include' });
      if (!res.ok) return { orders: 0, disputes: 0, vendorApps: 0, deposits: 0, withdrawals: 0, chat: 0 };
      return res.json();
    },
    refetchInterval: 30_000,
    staleTime: 25_000,
  });

  const markSeen = useCallback((topic: string) => {
    setSeen(prev => {
      const current = rawCounts ? ((rawCounts as any)[topic] ?? 0) : (prev[topic] ?? 0);
      const next = { ...prev, [topic]: current };
      saveSeen('admin', next);
      return next;
    });
  }, [rawCounts]);

  const counts: AdminCounts = {
    orders: effective(rawCounts?.orders ?? 0, seen.orders ?? 0),
    disputes: effective(rawCounts?.disputes ?? 0, seen.disputes ?? 0),
    vendorApps: effective(rawCounts?.vendorApps ?? 0, seen.vendorApps ?? 0),
    deposits: effective(rawCounts?.deposits ?? 0, seen.deposits ?? 0),
    withdrawals: effective(rawCounts?.withdrawals ?? 0, seen.withdrawals ?? 0),
    chat: effective(rawCounts?.chat ?? 0, seen.chat ?? 0),
  };

  useEffect(() => {
    if (!rawCounts) return;
    const prev = getPrev('admin');
    let played = false;
    for (const [topic, current] of Object.entries(rawCounts)) {
      const previous = prev[topic] ?? 0;
      const toastKey = `${topic}-${current}`;
      if (current > previous && !firedRef.current.has(toastKey)) {
        firedRef.current.add(toastKey);
        const diff = current - previous;
        if (!played) { playPing(); played = true; }
        toast({
          title: TOPIC_LABELS[topic] || topic,
          description: `${diff > 1 ? `${diff} new items` : "1 new item"} pending`,
        });
      }
    }
    setPrev('admin', rawCounts as any);
  }, [rawCounts]);

  return { counts, markSeen, rawCounts: rawCounts ?? null, muted, toggleMute };
}

export function useVendorNotifications() {
  const { toast } = useToast();
  const firedRef = useRef<Set<string>>(new Set());
  const [seen, setSeen] = useState<Record<string, number>>(() => loadSeen('vendor'));
  const { muted, toggle: toggleMute } = useSoundMute();

  const { data: rawCounts } = useQuery<VendorCounts>({
    queryKey: ['/api/vendor/notification-counts'],
    queryFn: async () => {
      const res = await fetch('/api/vendor/notification-counts', { credentials: 'include' });
      if (!res.ok) return { orders: 0, disputes: 0, chat: 0 };
      return res.json();
    },
    refetchInterval: 30_000,
    staleTime: 25_000,
  });

  const markSeen = useCallback((topic: string) => {
    setSeen(prev => {
      const current = rawCounts ? ((rawCounts as any)[topic] ?? 0) : (prev[topic] ?? 0);
      const next = { ...prev, [topic]: current };
      saveSeen('vendor', next);
      return next;
    });
  }, [rawCounts]);

  const counts: VendorCounts = {
    orders: effective(rawCounts?.orders ?? 0, seen.orders ?? 0),
    disputes: effective(rawCounts?.disputes ?? 0, seen.disputes ?? 0),
    chat: effective(rawCounts?.chat ?? 0, seen.chat ?? 0),
  };

  useEffect(() => {
    if (!rawCounts) return;
    const prev = getPrev('vendor');
    let played = false;
    for (const [topic, current] of Object.entries(rawCounts)) {
      const previous = prev[topic] ?? 0;
      const toastKey = `${topic}-${current}`;
      if (current > previous && !firedRef.current.has(toastKey)) {
        firedRef.current.add(toastKey);
        const diff = current - previous;
        if (!played) { playPing(); played = true; }
        toast({
          title: TOPIC_LABELS[topic] || topic,
          description: `${diff > 1 ? `${diff} new items` : "1 new item"} pending`,
        });
      }
    }
    setPrev('vendor', rawCounts as any);
  }, [rawCounts]);

  return { counts, markSeen, rawCounts: rawCounts ?? null, muted, toggleMute };
}
