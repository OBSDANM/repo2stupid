import { useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { useAuth } from "@/hooks/use-auth";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { User, Lock, Save, ShieldCheck } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

export default function AdminProfile() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [username, setUsername] = useState(user?.username || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const updateUsername = useMutation({
    mutationFn: () => apiRequest("PATCH", "/api/users/me/username", { username }),
    onSuccess: () => {
      toast({ title: "Username updated", description: "Your username has been changed successfully." });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const updatePassword = useMutation({
    mutationFn: () => apiRequest("PATCH", "/api/users/me/password", { currentPassword, newPassword }),
    onSuccess: () => {
      toast({ title: "Password updated", description: "Your password has been changed successfully." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords don't match", description: "New password and confirm password must match.", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "Password too short", description: "Password must be at least 6 characters.", variant: "destructive" });
      return;
    }
    updatePassword.mutate();
  };

  return (
    <AdminLayout>
      <div className="p-8 max-w-2xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold flex items-center gap-3">
            <ShieldCheck className="w-7 h-7 text-primary" />Admin Profile
          </h1>
          <p className="text-muted-foreground mt-1">Manage your admin account credentials.</p>
        </div>

        {/* Current info */}
        <div className="glass-morphism rounded-2xl p-6 border border-primary/10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <span className="text-2xl font-display font-black text-primary">
              {(user?.username || "A").charAt(0).toUpperCase()}
            </span>
          </div>
          <div>
            <p className="font-display font-bold text-lg">{user?.username}</p>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold text-primary mt-0.5">Administrator</p>
          </div>
        </div>

        {/* Change Username */}
        <div className="glass-morphism rounded-2xl p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />Change Username
          </h2>
          <div className="space-y-2">
            <label className="text-sm font-medium">New Username</label>
            <Input
              className="bg-background"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Enter new username"
              minLength={3}
              data-testid="input-admin-username"
            />
            <p className="text-xs text-muted-foreground">Must be at least 3 characters and unique across the platform.</p>
          </div>
          <Button
            onClick={() => updateUsername.mutate()}
            disabled={updateUsername.isPending || !username.trim() || username === user?.username}
            className="w-full"
            data-testid="button-save-username"
          >
            {updateUsername.isPending ? "Saving..." : <><Save className="w-4 h-4 mr-2" />Save Username</>}
          </Button>
        </div>

        {/* Change Password */}
        <form onSubmit={handlePasswordSubmit} className="glass-morphism rounded-2xl p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary" />Change Password
          </h2>
          <div className="space-y-2">
            <label className="text-sm font-medium">Current Password</label>
            <Input
              type="password"
              className="bg-background"
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              required
              data-testid="input-current-password"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">New Password</label>
            <Input
              type="password"
              className="bg-background"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              required
              minLength={6}
              data-testid="input-new-password"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Confirm New Password</label>
            <Input
              type="password"
              className="bg-background"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              required
              data-testid="input-confirm-password"
            />
          </div>
          <Button
            type="submit"
            disabled={updatePassword.isPending || !currentPassword || !newPassword || !confirmPassword}
            className="w-full"
            data-testid="button-save-password"
          >
            {updatePassword.isPending ? "Updating..." : <><Lock className="w-4 h-4 mr-2" />Update Password</>}
          </Button>
        </form>
      </div>
    </AdminLayout>
  );
}
