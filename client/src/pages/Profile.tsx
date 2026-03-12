import { useState } from "react";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { User, Lock, Shield, Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function UserProfile() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [username, setUsername] = useState(user?.username || "");
  const [usernameLoading, setUsernameLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);

  if (!user) return null;

  const handleUsernameChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim() === user.username) { toast({ title: "No change", description: "Username is the same." }); return; }
    setUsernameLoading(true);
    try {
      const res = await fetch('/api/users/me/username', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username: username.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast({ title: "Username updated", description: "Your username has been changed." });
      window.location.reload();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setUsernameLoading(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) { toast({ title: "Passwords don't match", variant: "destructive" }); return; }
    if (newPassword.length < 6) { toast({ title: "Password too short", description: "Minimum 6 characters.", variant: "destructive" }); return; }
    setPasswordLoading(true);
    try {
      const res = await fetch('/api/users/me/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast({ title: "Password changed", description: "Your password has been updated." });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold">My Profile</h1>
          <p className="text-muted-foreground mt-1">Manage your account details and security.</p>
        </div>

        {/* Account info */}
        <Card className="bg-card border-border mb-6">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-secondary border border-border flex items-center justify-center text-2xl font-bold">
                {user.username[0].toUpperCase()}
              </div>
              <div>
                <p className="text-xl font-semibold">{user.username}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs capitalize">{user.role}</Badge>
                  {user.isVip && (
                    <Badge className="text-xs bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
                      <Crown className="w-3 h-3 mr-1" /> VIP
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Change Username */}
        <Card className="bg-card border-border mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="w-4 h-4" /> Change Username
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUsernameChange} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">New Username</label>
                <Input
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="bg-background"
                  placeholder="Enter new username"
                  minLength={3}
                  required
                  data-testid="input-username"
                />
              </div>
              <Button type="submit" disabled={usernameLoading} data-testid="button-save-username">
                {usernameLoading ? "Saving..." : "Save Username"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="w-4 h-4" /> Change Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Current Password</label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  className="bg-background"
                  required
                  data-testid="input-current-password"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">New Password</label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="bg-background"
                  minLength={6}
                  required
                  data-testid="input-new-password"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Confirm New Password</label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="bg-background"
                  minLength={6}
                  required
                  data-testid="input-confirm-password"
                />
              </div>
              <Button type="submit" disabled={passwordLoading} data-testid="button-save-password">
                {passwordLoading ? "Saving..." : "Change Password"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="mt-6 p-4 rounded-xl border border-border bg-secondary/10 flex items-center gap-3">
          <Shield className="w-5 h-5 text-muted-foreground shrink-0" />
          <p className="text-sm text-muted-foreground">All data is encrypted in transit. Never share your password with anyone, including support staff.</p>
        </div>
      </div>
    </Layout>
  );
}
