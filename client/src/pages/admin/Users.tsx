import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAdminUsers, useAdminUpdateWallet, useAdminGrantVip, useAdminDeleteUser, useAdminRevokeVip, useAdminChangeUsername, useAdminChangeRole } from "@/hooks/use-admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatPHP } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Wallet, Plus, Minus, Crown, Trash2, XCircle, User, Search, X, Shield } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

const ROLE_CONFIG: Record<string, { label: string; color: string }> = {
  admin:  { label: "Admin",  color: "bg-primary/20 text-primary border-primary/30" },
  vendor: { label: "Vendor", color: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  user:   { label: "User",   color: "bg-secondary text-muted-foreground border-border" },
};

export default function AdminUsers() {
  const { data: users, isLoading } = useAdminUsers();
  const updateWallet = useAdminUpdateWallet();
  const grantVip = useAdminGrantVip();
  const revokeVip = useAdminRevokeVip();
  const deleteUser = useAdminDeleteUser();
  const changeUsername = useAdminChangeUsername();
  const changeRole = useAdminChangeRole();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [walletOpen, setWalletOpen] = useState(false);
  const [vipOpen, setVipOpen] = useState(false);
  const [usernameOpen, setUsernameOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<'credit'|'debit'>('credit');
  const [description, setDescription] = useState("");
  const [vipDays, setVipDays] = useState("30");
  const [newUsername, setNewUsername] = useState("");
  const [newRole, setNewRole] = useState("user");

  const filteredUsers = (users ?? []).filter(u => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return u.username.toLowerCase().includes(q) || u.role.toLowerCase().includes(q);
  });

  const handleOpenWallet = (user: any) => {
    setSelectedUser(user);
    setAmount("");
    setDescription("Manual adjustment by admin");
    setType('credit');
    setWalletOpen(true);
  };

  const handleOpenVip = (user: any) => {
    setSelectedUser(user);
    setVipDays("30");
    setVipOpen(true);
  };

  const handleOpenUsername = (user: any) => {
    setSelectedUser(user);
    setNewUsername(user.username);
    setUsernameOpen(true);
  };

  const handleOpenRole = (user: any) => {
    setSelectedUser(user);
    setNewRole(user.role);
    setRoleOpen(true);
  };

  const handleWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateWallet.mutateAsync({ userId: selectedUser.id, amount: Math.round(parseFloat(amount) * 100), type, description });
      toast({ title: "Wallet updated" });
      setWalletOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleVipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await grantVip.mutateAsync({ userId: selectedUser.id, durationDays: parseInt(vipDays) });
      toast({ title: `VIP granted for ${vipDays} days` });
      setVipOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleRevokeVip = async (user: any) => {
    if (!confirm(`Revoke VIP from "${user.username}"?`)) return;
    try {
      await revokeVip.mutateAsync(user.id);
      toast({ title: "VIP revoked" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleDeleteUser = async (user: any) => {
    if (!confirm(`Delete user "${user.username}"? This cannot be undone.`)) return;
    try {
      await deleteUser.mutateAsync(user.id);
      toast({ title: "User deleted" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await changeUsername.mutateAsync({ userId: selectedUser.id, username: newUsername });
      toast({ title: "Username updated" });
      setUsernameOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newRole === selectedUser.role) { setRoleOpen(false); return; }
    try {
      await changeRole.mutateAsync({ userId: selectedUser.id, role: newRole });
      toast({ title: "Role updated", description: `${selectedUser.username} is now ${newRole}.` });
      setRoleOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold">Users & Wallets</h1>
            <p className="text-muted-foreground">Manage accounts, roles, wallet balances, and VIP status.</p>
          </div>
          {!isLoading && (
            <p className="text-sm text-muted-foreground shrink-0">
              {filteredUsers.length} of {users?.length ?? 0} users
            </p>
          )}
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            className="pl-9 pr-9 bg-card border-border h-10"
            placeholder="Search by username or role…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            data-testid="input-user-search"
          />
          {search && (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => setSearch("")}
              data-testid="button-clear-user-search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Wallet</TableHead>
                <TableHead>VIP</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                    {search ? `No users matching "${search}"` : "No users yet."}
                  </TableCell>
                </TableRow>
              ) : filteredUsers.map(user => (
                <TableRow key={user.id} className="border-border" data-testid={`row-user-${user.id}`}>
                  <TableCell className="font-medium">{user.username}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-xs font-bold uppercase tracking-wider cursor-pointer ${ROLE_CONFIG[user.role]?.color ?? "bg-secondary text-muted-foreground"}`}
                      onClick={() => user.id !== currentUser?.id && handleOpenRole(user)}
                      title={user.id !== currentUser?.id ? "Click to change role" : undefined}
                      data-testid={`badge-role-${user.id}`}
                    >
                      {user.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-primary font-bold">{formatPHP(user.walletBalance)}</TableCell>
                  <TableCell>
                    {user.isVip ? (
                      <div className="flex items-center gap-2">
                        <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30"><Crown className="w-3 h-3 mr-1" />VIP</Badge>
                        <button
                          className="text-xs text-destructive hover:underline"
                          onClick={() => handleRevokeVip(user)}
                          data-testid={`button-revoke-vip-${user.id}`}
                        >Revoke</button>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{new Date(user.createdAt!).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button size="sm" variant="outline" className="rounded-lg" onClick={() => handleOpenUsername(user)} title="Change username" data-testid={`button-username-${user.id}`}>
                        <User className="w-3.5 h-3.5" />
                      </Button>
                      {user.id !== currentUser?.id && (
                        <Button size="sm" variant="outline" className="rounded-lg border-purple-500/40 text-purple-400 hover:bg-purple-500/10" onClick={() => handleOpenRole(user)} title="Change role" data-testid={`button-role-${user.id}`}>
                          <Shield className="w-3.5 h-3.5 mr-1" /> Role
                        </Button>
                      )}
                      <Button size="sm" variant="outline" className="rounded-lg" onClick={() => handleOpenWallet(user)} data-testid={`button-wallet-${user.id}`}>
                        <Wallet className="w-3.5 h-3.5 mr-1.5" /> Wallet
                      </Button>
                      <Button size="sm" variant="outline" className="rounded-lg border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/10" onClick={() => handleOpenVip(user)} data-testid={`button-vip-${user.id}`}>
                        <Crown className="w-3.5 h-3.5 mr-1.5" /> VIP
                      </Button>
                      {user.id !== currentUser?.id && user.role !== 'admin' && (
                        <Button size="sm" variant="ghost" className="rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => handleDeleteUser(user)} data-testid={`button-delete-user-${user.id}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Wallet Dialog */}
        <Dialog open={walletOpen} onOpenChange={setWalletOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Update Wallet — {selectedUser?.username}</DialogTitle></DialogHeader>
            {selectedUser && (
              <form onSubmit={handleWalletSubmit} className="space-y-6 pt-4">
                <div className="bg-secondary/50 p-4 rounded-xl text-center border border-border">
                  <p className="text-sm text-muted-foreground mb-1">Current Balance</p>
                  <p className="text-2xl font-display font-bold text-primary">{formatPHP(selectedUser.walletBalance)}</p>
                </div>
                <div className="flex gap-2 p-1 bg-background border border-border rounded-xl">
                  <div className={`flex-1 text-center py-2 rounded-lg cursor-pointer font-medium text-sm transition-colors ${type === 'credit' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`} onClick={() => setType('credit')}><Plus className="w-4 h-4 inline mr-1" />Add</div>
                  <div className={`flex-1 text-center py-2 rounded-lg cursor-pointer font-medium text-sm transition-colors ${type === 'debit' ? 'bg-destructive text-destructive-foreground' : 'text-muted-foreground hover:bg-secondary'}`} onClick={() => setType('debit')}><Minus className="w-4 h-4 inline mr-1" />Deduct</div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Amount (PHP)</label>
                  <Input required type="number" step="0.01" min="0.01" className="bg-background h-12 text-lg" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" data-testid="input-wallet-amount" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Description</label>
                  <Input required className="bg-background" value={description} onChange={e => setDescription(e.target.value)} data-testid="input-wallet-description" />
                </div>
                <Button type="submit" className={`w-full h-12 ${type === 'debit' ? 'bg-destructive hover:bg-destructive/90 text-destructive-foreground' : ''}`} disabled={updateWallet.isPending} data-testid="button-wallet-submit">
                  {updateWallet.isPending ? "Processing..." : `Confirm ${type === 'credit' ? 'Addition' : 'Deduction'}`}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* VIP Dialog */}
        <Dialog open={vipOpen} onOpenChange={setVipOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle><Crown className="w-4 h-4 inline mr-2 text-yellow-400" />Grant VIP — {selectedUser?.username}</DialogTitle></DialogHeader>
            <form onSubmit={handleVipSubmit} className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Duration (days)</label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={vipDays} onChange={e => setVipDays(e.target.value)}>
                  <option value="30">30 days (Monthly)</option>
                  <option value="90">90 days (Quarterly)</option>
                  <option value="365">365 days (Annual)</option>
                  <option value="9999">Permanent</option>
                </select>
              </div>
              <p className="text-xs text-muted-foreground">This grants free VIP status without deducting from user's wallet.</p>
              <Button type="submit" className="w-full border-yellow-500/40 bg-yellow-500/10 text-yellow-400 hover:bg-yellow-500/20" disabled={grantVip.isPending} data-testid="button-grant-vip">
                {grantVip.isPending ? "Granting..." : "Grant VIP"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Change Username Dialog */}
        <Dialog open={usernameOpen} onOpenChange={setUsernameOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle><User className="w-4 h-4 inline mr-2" />Change Username — {selectedUser?.username}</DialogTitle></DialogHeader>
            <form onSubmit={handleUsernameSubmit} className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">New Username</label>
                <Input required className="bg-background" value={newUsername} onChange={e => setNewUsername(e.target.value)} data-testid="input-new-username" />
              </div>
              <Button type="submit" className="w-full" disabled={changeUsername.isPending} data-testid="button-change-username">
                {changeUsername.isPending ? "Updating..." : "Update Username"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Change Role Dialog */}
        <Dialog open={roleOpen} onOpenChange={setRoleOpen}>
          <DialogContent className="bg-card border-border">
            <DialogHeader>
              <DialogTitle><Shield className="w-4 h-4 inline mr-2 text-purple-400" />Change Role — {selectedUser?.username}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleRoleSubmit} className="space-y-5 pt-4">
              <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                <p className="text-xs text-muted-foreground mb-1">Current Role</p>
                <Badge variant="outline" className={`text-xs font-bold uppercase tracking-wider ${ROLE_CONFIG[selectedUser?.role]?.color ?? ""}`}>
                  {selectedUser?.role}
                </Badge>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Set New Role</label>
                <Select value={newRole} onValueChange={setNewRole}>
                  <SelectTrigger className="bg-background border-border" data-testid="select-new-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    <SelectItem value="user">User — regular buyer</SelectItem>
                    <SelectItem value="vendor">Vendor — can create a shop</SelectItem>
                    <SelectItem value="admin">Admin — full platform access</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">
                Setting a user to <strong>vendor</strong> role will automatically create a shop for them using their username.
                Setting to <strong>admin</strong> grants full access to the admin panel.
              </p>
              <Button
                type="submit"
                className="w-full"
                disabled={changeRole.isPending || newRole === selectedUser?.role}
                data-testid="button-confirm-role"
              >
                {changeRole.isPending ? "Updating..." : `Set role to "${newRole}"`}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
