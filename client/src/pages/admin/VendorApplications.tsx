import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAdminVendorApplications, useAdminProcessVendorApplication } from "@/hooks/use-admin";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { ClipboardList, CheckCircle, XCircle, Eye, Store } from "lucide-react";

export default function AdminVendorApplications() {
  const { data: applications, isLoading } = useAdminVendorApplications();
  const processApp = useAdminProcessVendorApplication();
  const { toast } = useToast();
  const [viewApp, setViewApp] = useState<any>(null);
  const [adminNote, setAdminNote] = useState("");

  const pendingCount = Array.isArray(applications) ? applications.filter(a => a.status === 'pending').length : 0;
  const approvedCount = Array.isArray(applications) ? applications.filter(a => a.status === 'approved').length : 0;

  const handleProcess = async (id: number, status: 'approved' | 'rejected') => {
    try {
      await processApp.mutateAsync({ id, status, adminNote: adminNote || undefined });
      toast({ title: status === 'approved' ? "Application approved! Vendor account created." : "Application rejected." });
      setViewApp(null);
      setAdminNote("");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'pending') return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Pending</Badge>;
    if (status === 'approved') return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Approved</Badge>;
    return <Badge variant="secondary" className="bg-red-500/20 text-red-400 border-red-500/30">Rejected</Badge>;
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">Vendor Applications</h1>
          <p className="text-muted-foreground">Review and approve vendor registration requests.</p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Pending Review", value: pendingCount, color: "text-yellow-400" },
            { label: "Approved", value: approvedCount, color: "text-green-400" },
            { label: "Total", value: Array.isArray(applications) ? applications.length : 0, color: "text-primary" },
          ].map(stat => (
            <div key={stat.label} className="bg-card border border-border rounded-xl p-4">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className={`text-2xl font-display font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <table className="w-full">
            <thead className="bg-secondary/50">
              <tr>
                <th className="text-left p-4 text-sm font-medium">Applicant</th>
                <th className="text-left p-4 text-sm font-medium">Shop Name</th>
                <th className="text-left p-4 text-sm font-medium">Max Price</th>
                <th className="text-left p-4 text-sm font-medium">Screenshot</th>
                <th className="text-left p-4 text-sm font-medium">Date</th>
                <th className="text-left p-4 text-sm font-medium">Status</th>
                <th className="text-right p-4 text-sm font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</td></tr>
              ) : !Array.isArray(applications) || applications.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">No applications yet.</td></tr>
              ) : applications.map(app => (
                <tr key={app.id} className="border-t border-border" data-testid={`row-app-${app.id}`}>
                  <td className="p-4 font-medium">{app.user?.username || `User #${app.userId}`}</td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      {app.logoUrl && <img src={app.logoUrl} className="w-7 h-7 rounded object-cover" />}
                      <span>{app.shopName}</span>
                    </div>
                  </td>
                  <td className="p-4 font-mono text-primary font-bold">{formatPHP(app.maxProductPrice)}</td>
                  <td className="p-4">
                    {app.screenshotData ? (
                      <span className="text-green-400 text-xs font-medium flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5" />Uploaded
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs">None</span>
                    )}
                  </td>
                  <td className="p-4 text-sm text-muted-foreground">{new Date(app.createdAt).toLocaleDateString()}</td>
                  <td className="p-4">{statusBadge(app.status)}</td>
                  <td className="p-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button size="sm" variant="outline" className="rounded-lg" onClick={() => { setViewApp(app); setAdminNote(""); }} data-testid={`button-view-app-${app.id}`}>
                        <Eye className="w-3.5 h-3.5 mr-1" />View
                      </Button>
                      {app.status === 'pending' && (
                        <>
                          <Button size="sm" className="rounded-lg bg-green-600 hover:bg-green-700 text-white" onClick={() => handleProcess(app.id, 'approved')} disabled={processApp.isPending} data-testid={`button-approve-app-${app.id}`}>
                            <CheckCircle className="w-3.5 h-3.5 mr-1" />Approve
                          </Button>
                          <Button size="sm" variant="ghost" className="rounded-lg text-destructive hover:bg-destructive/10" onClick={() => handleProcess(app.id, 'rejected')} disabled={processApp.isPending} data-testid={`button-reject-app-${app.id}`}>
                            <XCircle className="w-3.5 h-3.5 mr-1" />Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* View Application Dialog */}
        <Dialog open={!!viewApp} onOpenChange={() => setViewApp(null)}>
          <DialogContent className="bg-card border-border max-w-2xl">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Store className="w-4 h-4" />Vendor Application — {viewApp?.shopName}</DialogTitle></DialogHeader>
            {viewApp && (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><span className="text-muted-foreground">Applicant:</span> <span className="font-medium">{viewApp.user?.username}</span></div>
                  <div><span className="text-muted-foreground">Max Product Price:</span> <span className="font-bold text-primary">{formatPHP(viewApp.maxProductPrice)}</span></div>
                  <div><span className="text-muted-foreground">Status:</span> {statusBadge(viewApp.status)}</div>
                  <div><span className="text-muted-foreground">Applied:</span> {new Date(viewApp.createdAt).toLocaleString()}</div>
                </div>

                {viewApp.shopDescription && (
                  <div className="bg-secondary/50 rounded-xl p-4">
                    <p className="text-sm text-muted-foreground mb-1">Shop Description</p>
                    <p className="text-sm">{viewApp.shopDescription}</p>
                  </div>
                )}

                {viewApp.screenshotData && (
                  <div>
                    <p className="text-sm font-medium mb-2">Payment Screenshot</p>
                    <img
                      src={`data:${viewApp.screenshotMime || 'image/jpeg'};base64,${viewApp.screenshotData}`}
                      alt="Payment proof"
                      className="w-full rounded-xl border border-border max-h-80 object-contain bg-black"
                    />
                  </div>
                )}

                {viewApp.status === 'pending' && (
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Admin Note (optional)</label>
                      <textarea
                        className="w-full bg-background border border-input rounded-md px-3 py-2 text-sm min-h-[80px]"
                        value={adminNote}
                        onChange={e => setAdminNote(e.target.value)}
                        placeholder="Reason for approval or rejection..."
                      />
                    </div>
                    <div className="flex gap-3">
                      <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white" onClick={() => handleProcess(viewApp.id, 'approved')} disabled={processApp.isPending} data-testid="button-confirm-approve">
                        <CheckCircle className="w-4 h-4 mr-2" />Approve Application
                      </Button>
                      <Button variant="outline" className="flex-1 border-destructive/50 text-destructive hover:bg-destructive/10" onClick={() => handleProcess(viewApp.id, 'rejected')} disabled={processApp.isPending} data-testid="button-confirm-reject">
                        <XCircle className="w-4 h-4 mr-2" />Reject
                      </Button>
                    </div>
                  </div>
                )}

                {viewApp.adminNote && (
                  <div className="bg-secondary/50 rounded-xl p-4">
                    <p className="text-sm text-muted-foreground mb-1">Admin Note</p>
                    <p className="text-sm">{viewApp.adminNote}</p>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
