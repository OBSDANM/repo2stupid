import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { FadeIn } from "@/components/FadeIn";
import { motion } from "framer-motion";
import { Lock, User, ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

export default function Register() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { register, isRegistering } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: siteConfig } = useQuery({
    queryKey: ['/api/site-config'],
    queryFn: async () => {
      const res = await fetch('/api/site-config');
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const siteName = siteConfig?.siteName || "Obsian Market";
  const logoSrc = siteConfig?.logoData
    ? `data:${siteConfig.logoMime};base64,${siteConfig.logoData}`
    : siteConfig?.logoUrl || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await register({ username, password });
      toast({ title: "Account created!", description: `Welcome to ${siteName}.` });
      setLocation("/dashboard");
    } catch (err: any) {
      toast({ title: "Registration Failed", description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background bg-wavy-pattern p-4 relative">
      {/* Logo only — top left */}
      <Link href="/" className="absolute top-6 left-6">
        <div className="w-9 h-9 bg-primary text-primary-foreground flex items-center justify-center rounded-xl font-display font-black text-lg overflow-hidden shadow-lg shadow-primary/20">
          {logoSrc ? (
            <img src={logoSrc} className="w-full h-full object-cover" alt={siteName} />
          ) : (
            <span>{siteName.charAt(0).toUpperCase()}</span>
          )}
        </div>
      </Link>

      <FadeIn className="w-full max-w-md">
        <div className="glass-morphism rounded-3xl border border-border/40 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-8 pt-10 pb-6 text-center">
            <FadeIn delay={0.05}>
              <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-xl shadow-primary/25 overflow-hidden">
                {logoSrc ? (
                  <img src={logoSrc} className="w-full h-full object-cover" alt={siteName} />
                ) : (
                  <span className="font-display font-black text-2xl text-primary-foreground">{siteName.charAt(0).toUpperCase()}</span>
                )}
              </div>
            </FadeIn>
            <FadeIn delay={0.1}>
              <h1 className="font-display text-2xl font-black tracking-tight">Create account</h1>
              <p className="text-sm text-muted-foreground mt-1">Join {siteName} today</p>
            </FadeIn>
          </div>

          {/* Form */}
          <div className="px-8 pb-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              <FadeIn delay={0.15}>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="username"
                    className="pl-10 h-11 bg-background/60 border-border/60 rounded-xl focus:border-primary/60 transition-colors"
                    placeholder="Choose a username"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    required
                    data-testid="input-username"
                  />
                </div>
              </FadeIn>

              <FadeIn delay={0.2}>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="password"
                    type="password"
                    className="pl-10 h-11 bg-background/60 border-border/60 rounded-xl focus:border-primary/60 transition-colors"
                    placeholder="Create a password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    data-testid="input-password"
                  />
                </div>
              </FadeIn>

              <FadeIn delay={0.25}>
                <Button
                  type="submit"
                  className="w-full h-11 rounded-xl font-semibold flex items-center justify-center gap-2 mt-2"
                  disabled={isRegistering}
                  data-testid="button-register"
                >
                  {isRegistering ? (
                    <motion.div
                      className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                    />
                  ) : (
                    <>Create Account <ArrowRight className="w-4 h-4" /></>
                  )}
                </Button>
              </FadeIn>
            </form>

            <FadeIn delay={0.3}>
              <p className="text-center text-muted-foreground text-sm mt-6">
                Already have an account?{" "}
                <Link href="/login" className="text-primary hover:underline font-semibold">
                  Sign in
                </Link>
              </p>
            </FadeIn>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}
