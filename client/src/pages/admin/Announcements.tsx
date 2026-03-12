import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Trash2, Upload, GripVertical, ExternalLink, Plus, Eye, EyeOff, Link } from "lucide-react";

type Slide = {
  id: number;
  imageData: string;
  imageMime: string;
  linkUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
};

export default function AdminAnnouncements() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkInputs, setLinkInputs] = useState<Record<number, string>>({});
  const [editingLink, setEditingLink] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: slides = [], isLoading } = useQuery<Slide[]>({
    queryKey: ["/api/admin/announcements"],
    queryFn: async () => {
      const res = await fetch("/api/admin/announcements", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const deleteSlide = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/admin/announcements/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] }); toast({ title: "Slide deleted" }); },
  });

  const updateSlide = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => apiRequest("PATCH", `/api/admin/announcements/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] }); qc.invalidateQueries({ queryKey: ["/api/announcements"] }); },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast({ title: "Please select an image file", variant: "destructive" }); return; }
    if (file.size > 5 * 1024 * 1024) { toast({ title: "Image must be under 5MB", variant: "destructive" }); return; }

    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = (reader.result as string).split(",")[1];
        const sortOrder = slides.length > 0 ? Math.max(...slides.map(s => s.sortOrder)) + 1 : 0;
        await apiRequest("POST", "/api/admin/announcements", {
          imageData: base64,
          imageMime: file.type,
          sortOrder,
        });
        qc.invalidateQueries({ queryKey: ["/api/admin/announcements"] });
        qc.invalidateQueries({ queryKey: ["/api/announcements"] });
        toast({ title: "Slide uploaded successfully" });
        if (fileRef.current) fileRef.current.value = "";
      };
      reader.readAsDataURL(file);
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const saveLink = (slide: Slide) => {
    const url = linkInputs[slide.id]?.trim() || null;
    updateSlide.mutate({ id: slide.id, data: { linkUrl: url || null } });
    setEditingLink(null);
    toast({ title: url ? "Link saved" : "Link removed" });
  };

  const moveSlide = (slide: Slide, direction: "up" | "down") => {
    const sorted = [...slides].sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = sorted.findIndex(s => s.id === slide.id);
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const other = sorted[swapIdx];
    updateSlide.mutate({ id: slide.id, data: { sortOrder: other.sortOrder } });
    updateSlide.mutate({ id: other.id, data: { sortOrder: slide.sortOrder } });
  };

  const sorted = [...slides].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <AdminLayout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Announcement Slides</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage the popup carousel shown to users on their first visit each session.</p>
        </div>

        <div className="border border-dashed border-border rounded-2xl p-6 text-center bg-secondary/20 hover:bg-secondary/30 transition-colors">
          <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium mb-1">Upload a new slide</p>
          <p className="text-xs text-muted-foreground mb-4">JPG, PNG, GIF, WebP — max 5MB</p>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} data-testid="input-slide-upload" />
          <Button onClick={() => fileRef.current?.click()} disabled={uploading} size="sm" data-testid="button-upload-slide">
            <Plus className="w-4 h-4 mr-2" /> {uploading ? "Uploading..." : "Choose Image"}
          </Button>
        </div>

        {isLoading && (
          <div className="grid gap-4">
            {[1, 2].map(i => <div key={i} className="h-32 rounded-2xl bg-secondary animate-pulse" />)}
          </div>
        )}

        {!isLoading && sorted.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-sm">No slides yet. Upload one above to get started.</p>
          </div>
        )}

        <div className="grid gap-4">
          {sorted.map((slide, idx) => {
            const imgSrc = `data:${slide.imageMime};base64,${slide.imageData}`;
            return (
              <div key={slide.id} className="bg-card border border-border rounded-2xl overflow-hidden" data-testid={`slide-card-${slide.id}`}>
                <div className="flex gap-4 p-4">
                  <div className="flex flex-col gap-1 justify-center shrink-0">
                    <button onClick={() => moveSlide(slide, "up")} disabled={idx === 0} className="p-1 rounded hover:bg-secondary disabled:opacity-30 transition-colors" aria-label="Move up">
                      <GripVertical className="w-4 h-4 rotate-90 text-muted-foreground" />
                    </button>
                    <button onClick={() => moveSlide(slide, "down")} disabled={idx === sorted.length - 1} className="p-1 rounded hover:bg-secondary disabled:opacity-30 transition-colors" aria-label="Move down">
                      <GripVertical className="w-4 h-4 -rotate-90 text-muted-foreground" />
                    </button>
                  </div>

                  <div className="w-32 h-20 rounded-xl overflow-hidden bg-secondary shrink-0">
                    <img src={imgSrc} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Slide {idx + 1}</span>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          {slide.isActive ? <Eye className="w-3.5 h-3.5 text-green-500" /> : <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />}
                          <Switch
                            checked={slide.isActive}
                            onCheckedChange={v => updateSlide.mutate({ id: slide.id, data: { isActive: v } })}
                            data-testid={`switch-slide-active-${slide.id}`}
                          />
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 w-8 p-0"
                          onClick={() => deleteSlide.mutate(slide.id)}
                          data-testid={`button-delete-slide-${slide.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {editingLink === slide.id ? (
                        <div className="flex gap-2">
                          <Input
                            className="h-8 text-xs"
                            placeholder="https://example.com or /shop"
                            value={linkInputs[slide.id] ?? slide.linkUrl ?? ""}
                            onChange={e => setLinkInputs(p => ({ ...p, [slide.id]: e.target.value }))}
                            onKeyDown={e => { if (e.key === "Enter") saveLink(slide); if (e.key === "Escape") setEditingLink(null); }}
                            autoFocus
                            data-testid={`input-slide-link-${slide.id}`}
                          />
                          <Button size="sm" className="h-8 shrink-0" onClick={() => saveLink(slide)} data-testid={`button-save-link-${slide.id}`}>Save</Button>
                          <Button size="sm" variant="ghost" className="h-8 shrink-0" onClick={() => setEditingLink(null)}>Cancel</Button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setLinkInputs(p => ({ ...p, [slide.id]: slide.linkUrl ?? "" })); setEditingLink(slide.id); }}
                          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors group"
                          data-testid={`button-edit-link-${slide.id}`}
                        >
                          <Link className="w-3 h-3" />
                          {slide.linkUrl ? (
                            <span className="text-primary truncate max-w-[200px]">{slide.linkUrl}</span>
                          ) : (
                            <span className="group-hover:text-foreground">Add a link (optional)</span>
                          )}
                          {slide.linkUrl && <ExternalLink className="w-3 h-3 opacity-50" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AdminLayout>
  );
}
