import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { LayoutGrid, Plus, Pencil, Trash2, Eye, EyeOff, ChevronUp, ChevronDown, Store, Layers, Shield, RotateCcw, Flame } from "lucide-react";
import type { HomeSection, VendorWithUser } from "@shared/schema";

const SECTION_TYPE_LABELS: Record<string, string> = {
  all_products: 'All Products',
  vendor: 'Vendor',
  featured: 'Featured',
  vendors: 'Vendors',
  members: 'Members',
};

const DEFAULT_FORM = {
  title: "",
  type: "all_products",
  vendorId: "" as string | number,
  sortOrder: 0,
  isVisible: true,
  cols: 4,
  rows: 2,
  mobileCols: 2,
  mobileRows: 2,
  speed: 2500,
  randomizeInterval: 0,
  scrollMode: 'auto' as string,
  hideControls: false,
  hideControlsMobile: true,
  tileGlow: false,
};

type FormState = typeof DEFAULT_FORM;

export default function AdminHomeSections() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<HomeSection | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const { data: sections = [], isLoading } = useQuery<HomeSection[]>({
    queryKey: ['/api/admin/home-sections'],
  });

  const { data: trashed = [] } = useQuery<HomeSection[]>({
    queryKey: ['/api/admin/home-sections/trash'],
    queryFn: async () => {
      const res = await fetch('/api/admin/home-sections/trash', { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: vendors = [] } = useQuery<VendorWithUser[]>({
    queryKey: ['/api/vendors'],
  });
  const activeVendors = vendors.filter(v => v.isActive);

  const invalidateSections = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/admin/home-sections'] });
    queryClient.invalidateQueries({ queryKey: ['/api/admin/home-sections/trash'] });
    queryClient.invalidateQueries({ queryKey: ['/api/home-sections'] });
  };

  const createSection = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/admin/home-sections', data),
    onSuccess: () => { invalidateSections(); toast({ title: "Section created" }); closeDialog(); },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const updateSection = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => apiRequest('PATCH', `/api/admin/home-sections/${id}`, data),
    onSuccess: () => { invalidateSections(); toast({ title: "Section updated" }); closeDialog(); },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const deleteSection = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/admin/home-sections/${id}`),
    onSuccess: () => { invalidateSections(); toast({ title: "Section moved to trash" }); },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const restoreSection = useMutation({
    mutationFn: (id: number) => apiRequest('POST', `/api/admin/home-sections/${id}/restore`),
    onSuccess: () => { invalidateSections(); toast({ title: "Section restored" }); },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const permanentDelete = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/admin/home-sections/${id}/permanent`),
    onSuccess: () => { invalidateSections(); toast({ title: "Section permanently deleted" }); },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const toggleVisible = (section: HomeSection) => {
    updateSection.mutate({ id: section.id, data: { isVisible: !section.isVisible } });
  };

  const moveSection = (section: HomeSection, direction: 'up' | 'down') => {
    const sorted = [...sections].sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = sorted.findIndex(s => s.id === section.id);
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const other = sorted[targetIdx];
    updateSection.mutate({ id: section.id, data: { sortOrder: other.sortOrder } });
    updateSection.mutate({ id: other.id, data: { sortOrder: section.sortOrder } });
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ ...DEFAULT_FORM, sortOrder: sections.length });
    setDialogOpen(true);
  };

  const openEdit = (section: HomeSection) => {
    setEditing(section);
    setForm({
      title: section.title,
      type: section.type,
      vendorId: section.vendorId ?? "",
      sortOrder: section.sortOrder,
      isVisible: section.isVisible,
      cols: section.cols,
      rows: section.rows,
      mobileCols: section.mobileCols ?? 2,
      mobileRows: section.mobileRows ?? 2,
      speed: section.speed,
      randomizeInterval: section.randomizeInterval ?? 0,
      scrollMode: section.scrollMode ?? 'auto',
      hideControls: section.hideControls ?? false,
      hideControlsMobile: section.hideControlsMobile ?? true,
      tileGlow: section.tileGlow ?? false,
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditing(null);
    setForm(DEFAULT_FORM);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      title: form.title,
      type: form.type,
      vendorId: form.type === 'vendor' && form.vendorId !== "" ? Number(form.vendorId) : null,
      sortOrder: Number(form.sortOrder),
      isVisible: form.isVisible,
      cols: Number(form.cols),
      rows: Number(form.rows),
      mobileCols: Number(form.mobileCols),
      mobileRows: Number(form.mobileRows),
      speed: Number(form.speed),
      randomizeInterval: Number(form.randomizeInterval),
      scrollMode: form.scrollMode,
      hideControls: form.hideControls,
      hideControlsMobile: form.hideControlsMobile,
      tileGlow: form.tileGlow,
    };
    if (editing) {
      updateSection.mutate({ id: editing.id, data });
    } else {
      createSection.mutate(data);
    }
  };

  const sorted = [...sections].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <AdminLayout>
      <div className="p-8 max-w-5xl mx-auto space-y-8">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-display font-bold flex items-center gap-3">
              <Layers className="w-7 h-7 text-primary" /> Home Sections
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage all sections on the homepage. Reorder, show/hide, or add new carousels. Protected sections cannot be deleted.
            </p>
          </div>
          <Button onClick={openCreate} className="rounded-xl" data-testid="button-add-section">
            <Plus className="w-4 h-4 mr-2" /> Add Section
          </Button>
        </div>

        {/* Active sections */}
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-secondary/30 animate-pulse border border-border" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground border border-dashed border-border rounded-xl">
            <LayoutGrid className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No sections yet</p>
            <p className="text-sm mt-1">Click "Add Section" to create your first homepage section.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sorted.map((section, idx) => {
              const vendor = activeVendors.find(v => v.id === section.vendorId);
              return (
                <div
                  key={section.id}
                  className={`flex items-center gap-4 p-4 rounded-xl border transition-colors ${section.isVisible ? 'bg-card border-border' : 'bg-card/50 border-border/50 opacity-60'}`}
                  data-testid={`row-section-${section.id}`}
                >
                  {/* Reorder */}
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      onClick={() => moveSection(section, 'up')}
                      disabled={idx === 0}
                      className="w-6 h-5 flex items-center justify-center rounded text-muted-foreground hover:text-foreground disabled:opacity-20 transition-colors hover:bg-secondary"
                      data-testid={`button-section-up-${section.id}`}
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveSection(section, 'down')}
                      disabled={idx === sorted.length - 1}
                      className="w-6 h-5 flex items-center justify-center rounded text-muted-foreground hover:text-foreground disabled:opacity-20 transition-colors hover:bg-secondary"
                      data-testid={`button-section-down-${section.id}`}
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold truncate">{section.title}</p>
                      {section.isProtected && (
                        <Badge variant="outline" className="text-xs shrink-0 border-amber-500/40 text-amber-400 gap-1">
                          <Shield className="w-2.5 h-2.5" /> Protected
                        </Badge>
                      )}
                      <Badge variant={section.type === 'vendor' ? 'default' : 'secondary'} className="text-xs shrink-0">
                        {section.type === 'vendor' ? <><Store className="w-3 h-3 mr-1" />Vendor</> : (SECTION_TYPE_LABELS[section.type] || section.type)}
                      </Badge>
                      {vendor && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          {vendor.logoUrl && <img src={vendor.logoUrl} className="w-3.5 h-3.5 rounded-full object-cover" alt="" />}
                          {vendor.shopName}
                        </span>
                      )}
                      {section.type === 'vendor' && !vendor && section.vendorId && (
                        <span className="text-xs text-destructive">Vendor not found</span>
                      )}
                    </div>
                    <div className="flex gap-3 mt-1 text-[11px] text-muted-foreground flex-wrap">
                      {(section.type === 'all_products' || section.type === 'vendor') && (
                        <>
                          <span>{section.cols} cols</span>
                          <span>{section.rows} rows</span>
                        </>
                      )}
                      <span>{(section.speed / 1000).toFixed(1)}s</span>
                      {(section.scrollMode === 'static' || section.scrollMode === 'on_new') && (
                        <span className="text-amber-400/80">
                          {section.scrollMode === 'static' ? '⏸ static' : '✦ on new'}
                        </span>
                      )}
                      {section.randomizeInterval > 0 && (
                        <span className="text-primary/70">↻ {section.randomizeInterval}min</span>
                      )}
                      {section.hideControls && (
                        <span className="text-muted-foreground/50">controls hidden</span>
                      )}
                      {section.tileGlow && (
                        <span className="text-muted-foreground/50">tile glow</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => toggleVisible(section)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors text-muted-foreground"
                      title={section.isVisible ? 'Hide section' : 'Show section'}
                      data-testid={`button-section-visibility-${section.id}`}
                    >
                      {section.isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => openEdit(section)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors text-muted-foreground"
                      data-testid={`button-section-edit-${section.id}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (section.isProtected) return;
                        if (!confirm(`Move "${section.title}" to trash?`)) return;
                        deleteSection.mutate(section.id);
                      }}
                      disabled={section.isProtected}
                      className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${section.isProtected ? 'opacity-20 cursor-not-allowed' : 'hover:bg-destructive/10 text-muted-foreground hover:text-destructive'}`}
                      title={section.isProtected ? 'Protected — cannot be deleted' : 'Move to trash'}
                      data-testid={`button-section-delete-${section.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {sorted.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Sections are displayed in order on the homepage. Use arrows to reorder and the eye icon to toggle visibility. Protected sections (shield icon) cannot be deleted.
          </p>
        )}

        {/* Trash / Recycle Bin */}
        {trashed.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Trash</h2>
              <Badge variant="secondary" className="text-xs">{trashed.length}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">Deleted sections are kept here. Restore them to bring them back, or permanently delete them to free up space.</p>
            <div className="space-y-2">
              {trashed.map(section => {
                const vendor = activeVendors.find(v => v.id === section.vendorId);
                return (
                  <div
                    key={section.id}
                    className="flex items-center gap-4 p-4 rounded-xl border border-border/50 bg-card/30 opacity-70"
                    data-testid={`row-trashed-${section.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold truncate line-through text-muted-foreground">{section.title}</p>
                        <Badge variant="secondary" className="text-xs shrink-0">
                          {SECTION_TYPE_LABELS[section.type] || section.type}
                        </Badge>
                        {vendor && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            {vendor.logoUrl && <img src={vendor.logoUrl} className="w-3.5 h-3.5 rounded-full object-cover" alt="" />}
                            {vendor.shopName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => restoreSection.mutate(section.id)}
                        disabled={restoreSection.isPending}
                        className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
                        data-testid={`button-restore-${section.id}`}
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                      <button
                        onClick={() => {
                          if (!confirm(`Permanently delete "${section.title}"? This cannot be undone.`)) return;
                          permanentDelete.mutate(section.id);
                        }}
                        disabled={permanentDelete.isPending}
                        className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-destructive/30 hover:bg-destructive/10 transition-colors text-destructive/70 hover:text-destructive"
                        data-testid={`button-perm-delete-${section.id}`}
                      >
                        <Flame className="w-3 h-3" /> Delete Forever
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={open => !open && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Section' : 'New Section'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Section Title</label>
              <Input
                placeholder="e.g. Latest Drop, New Arrivals…"
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                required
                data-testid="input-section-title"
              />
            </div>

            {/* Only allow product/vendor type for custom sections */}
            {(!editing || !editing.isProtected) && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Source</label>
                <div className="flex gap-2">
                  {[{ value: 'all_products', label: 'All Products' }, { value: 'vendor', label: 'Vendor' }].map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm({ ...form, type: opt.value, vendorId: "" })}
                      className={`flex-1 py-2 rounded-xl text-sm font-medium border transition-colors ${form.type === opt.value ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-secondary'}`}
                      data-testid={`button-type-${opt.value}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {form.type === 'vendor' && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Vendor</label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.vendorId}
                  onChange={e => setForm({ ...form, vendorId: e.target.value })}
                  required={form.type === 'vendor'}
                  data-testid="select-vendor"
                >
                  <option value="">Select a vendor…</option>
                  {activeVendors.map(v => (
                    <option key={v.id} value={v.id}>{v.shopName}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Grid settings — only for product carousels */}
            {(form.type === 'all_products' || form.type === 'vendor') && (
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold mb-2">Desktop Layout</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Columns</label>
                      <Input type="number" min={1} max={9} value={form.cols} onChange={e => setForm({ ...form, cols: Number(e.target.value) })} data-testid="input-cols" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Rows</label>
                      <Input type="number" min={1} max={6} value={form.rows} onChange={e => setForm({ ...form, rows: Number(e.target.value) })} data-testid="input-rows" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Speed (ms)</label>
                      <Input type="number" min={500} max={10000} step={100} value={form.speed} onChange={e => setForm({ ...form, speed: Number(e.target.value) })} data-testid="input-speed" />
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold mb-2">Mobile Layout</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Columns</label>
                      <Input type="number" min={1} max={4} value={form.mobileCols} onChange={e => setForm({ ...form, mobileCols: Number(e.target.value) })} data-testid="input-mobile-cols" />
                      <p className="text-xs text-muted-foreground">Tiles visible per row on phones</p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Rows</label>
                      <Input type="number" min={1} max={4} value={form.mobileRows} onChange={e => setForm({ ...form, mobileRows: Number(e.target.value) })} data-testid="input-mobile-rows" />
                      <p className="text-xs text-muted-foreground">Tiles stacked per column group</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Randomize interval — product carousels only */}
            {(form.type === 'all_products' || form.type === 'vendor') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Shuffle Products</label>
                  {form.randomizeInterval > 0 && (
                    <span className="text-xs text-primary/70">Every {form.randomizeInterval} min</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={1}
                    value={form.randomizeInterval}
                    onChange={e => setForm({ ...form, randomizeInterval: Number(e.target.value) })}
                    className="flex-1 accent-primary"
                    data-testid="input-randomize-interval"
                  />
                  <span className="text-sm font-bold tabular-nums w-16 text-right">
                    {form.randomizeInterval === 0 ? 'Off' : `${form.randomizeInterval} min`}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {form.randomizeInterval === 0
                    ? 'Products display in their default order. Drag the slider to enable shuffling.'
                    : `Products will be shuffled every ${form.randomizeInterval} minute${form.randomizeInterval === 1 ? '' : 's'} (${(60 / form.randomizeInterval).toFixed(1)}× per hour).`}
                </p>
              </div>
            )}

            {/* Scroll Mode — product carousels only */}
            {(form.type === 'all_products' || form.type === 'vendor') && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Scroll Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { value: 'auto', label: 'Auto', desc: 'Loops continuously' },
                    { value: 'static', label: 'Static', desc: 'Never auto-scrolls' },
                    { value: 'on_new', label: 'On New', desc: 'Advances on new products' },
                  ] as const).map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm({ ...form, scrollMode: opt.value })}
                      className={`py-2 px-1 rounded-xl text-xs font-medium border transition-colors text-center ${form.scrollMode === opt.value ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-secondary'}`}
                      data-testid={`button-scroll-mode-${opt.value}`}
                    >
                      <div>{opt.label}</div>
                      <div className="text-[9px] opacity-70 mt-0.5 leading-tight">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Col/Row Controls visibility — product carousels only */}
            {(form.type === 'all_products' || form.type === 'vendor') && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold">User Col/Row Controls</p>
                <div className="flex items-center justify-between py-2 border border-border rounded-xl px-3">
                  <div>
                    <p className="text-sm font-medium">Desktop Controls</p>
                    <p className="text-xs text-muted-foreground">Show layout buttons on desktop</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, hideControls: !form.hideControls })}
                    className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${!form.hideControls ? 'bg-primary' : 'bg-secondary'}`}
                    data-testid="toggle-hide-controls"
                  >
                    <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${!form.hideControls ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
                <div className="flex items-center justify-between py-2 border border-border rounded-xl px-3">
                  <div>
                    <p className="text-sm font-medium">Mobile Controls</p>
                    <p className="text-xs text-muted-foreground">Show layout buttons on phones</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, hideControlsMobile: !form.hideControlsMobile })}
                    className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${!form.hideControlsMobile ? 'bg-primary' : 'bg-secondary'}`}
                    data-testid="toggle-hide-controls-mobile"
                  >
                    <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${!form.hideControlsMobile ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              </div>
            )}

            {/* Tile Glow toggle — product carousels only */}
            {(form.type === 'all_products' || form.type === 'vendor') && (
              <div className="flex items-center justify-between py-2 border border-border rounded-xl px-3">
                <div>
                  <p className="text-sm font-medium">Tile Glow on Hover</p>
                  <p className="text-xs text-muted-foreground">Each carousel tile glows with a unique color when hovered</p>
                </div>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, tileGlow: !form.tileGlow })}
                  className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${form.tileGlow ? 'bg-primary' : 'bg-secondary'}`}
                  data-testid="toggle-tile-glow"
                >
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.tileGlow ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Sort Order</label>
              <Input type="number" min={0} value={form.sortOrder} onChange={e => setForm({ ...form, sortOrder: Number(e.target.value) })} data-testid="input-sort-order" />
              <p className="text-xs text-muted-foreground">Lower numbers appear first. Use arrows on the list to reorder easily.</p>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <div
                onClick={() => setForm({ ...form, isVisible: !form.isVisible })}
                className={`relative rounded-full transition-colors cursor-pointer ${form.isVisible ? 'bg-primary' : 'bg-secondary border border-border'}`}
                style={{ width: 40, height: 22 }}
                data-testid="toggle-visible"
              >
                <div
                  className="absolute top-0.5 rounded-full bg-white shadow transition-transform"
                  style={{ width: 18, height: 18, transform: form.isVisible ? 'translateX(19px)' : 'translateX(2px)' }}
                />
              </div>
              <span className="text-sm font-medium">{form.isVisible ? 'Visible on homepage' : 'Hidden from homepage'}</span>
            </label>

            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeDialog} className="flex-1">Cancel</Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={createSection.isPending || updateSection.isPending}
                data-testid="button-section-submit"
              >
                {editing ? 'Save Changes' : 'Create Section'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
