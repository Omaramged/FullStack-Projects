"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { register as apiRegister } from "@/services/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
export default function RegisterPage() {
  const router = useRouter(); const { refresh } = useAuth();
  const [name, setName] = useState(""); const [username, setUsername] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setError(""); setLoading(true);
    try { await apiRegister({ name, username, email, password }); await refresh(); router.push("/chat"); } catch (err) { setError(err instanceof Error ? err.message : "Registration failed"); } finally { setLoading(false); } };
  return (<div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4"><div className="w-full max-w-md space-y-6">
    <div className="text-center space-y-2"><div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground mx-auto"><MessageCircle className="h-6 w-6" /></div><h1 className="text-2xl font-bold">Create your account</h1><p className="text-muted-foreground text-sm">Join ChatWave</p></div>
    <Card className="shadow-lg"><CardContent className="pt-6"><form onSubmit={submit} className="space-y-4">
      <div className="space-y-2"><Label>Full name</Label><Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Jane Doe" /></div>
      <div className="space-y-2"><Label>Username</Label><Input value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="jane_doe" /></div>
      <div className="space-y-2"><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" /></div>
      <div className="space-y-2"><Label>Password</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>{loading ? "Creating..." : "Create account"}</Button>
      <p className="text-sm text-muted-foreground text-center">Already have an account? <Link href="/login" className="text-primary font-medium hover:underline">Sign in</Link></p>
    </form></CardContent></Card></div></div>);
}