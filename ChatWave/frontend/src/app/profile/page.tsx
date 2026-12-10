"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { updateProfile, changePassword } from "@/services/auth";
import { uploadAttachment } from "@/services/chat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading, refresh } = useAuth();
  const [name, setName] = useState(""); const [bio, setBio] = useState(""); const [avatar, setAvatar] = useState("");
  const [cur, setCur] = useState(""); const [next, setNext] = useState(""); const [msg, setMsg] = useState("");
  useEffect(() => { if (!loading && !user) router.replace("/login"); if (user) { setName(user.name); setBio(user.bio ?? ""); setAvatar(user.avatar ?? ""); } }, [user, loading, router]);
  if (!user) return <div className="p-6">Loading...</div>;
  const save = async (e: React.FormEvent) => { e.preventDefault(); await updateProfile({ name, bio, avatar }); await refresh(); setMsg("Profile updated."); };
  const changePw = async (e: React.FormEvent) => { e.preventDefault(); try { await changePassword(cur, next); setMsg("Password changed."); setCur(""); setNext(""); } catch (err) { setMsg(err instanceof Error ? err.message : "Failed"); } };
  const onAvatar = async (f: File) => { try { const r = await uploadAttachment(f); setAvatar(r.data.url); } catch (err) { setMsg(err instanceof Error ? err.message : "Upload failed"); } };
  return (
    <div className="container mx-auto px-6 py-10 max-w-xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Profile & settings</h1>
      {msg && <p className="text-sm text-primary font-medium">{msg}</p>}
      <Card><CardHeader><CardTitle>Profile</CardTitle></CardHeader><CardContent>
        <form onSubmit={save} className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16"><AvatarImage src={avatar} /><AvatarFallback>{user.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
            <label className="text-sm"><span className="text-muted-foreground block mb-1">Profile image</span><input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) onAvatar(f); }} /></label>
          </div>
          <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <p className="text-sm text-muted-foreground">Username: @{user.username} · {user.email}</p>
          <div className="space-y-2"><Label>Bio</Label><Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} /></div>
          <Button type="submit">Save profile</Button>
        </form>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Change password</CardTitle></CardHeader><CardContent>
        <form onSubmit={changePw} className="space-y-4">
          <div className="space-y-2"><Label>Current password</Label><Input type="password" value={cur} onChange={(e) => setCur(e.target.value)} required /></div>
          <div className="space-y-2"><Label>New password</Label><Input type="password" value={next} onChange={(e) => setNext(e.target.value)} required /></div>
          <Button type="submit" variant="outline">Change password</Button>
        </form>
      </CardContent></Card>
    </div>
  );
}