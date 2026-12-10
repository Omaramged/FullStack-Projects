"use client";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { MessageCircle } from "lucide-react";
export function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg"><span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><MessageCircle className="h-4 w-4" /></span>ChatWave</Link>
        <nav className="flex items-center gap-2">
          {user ? (<>
            <Link href="/chat" className="text-sm font-medium px-3 py-2">Chats</Link>
            <Link href="/profile" className="text-sm font-medium px-3 py-2 hidden sm:inline">{user.name}</Link>
            <Button variant="outline" size="sm" onClick={logout}>Logout</Button>
          </>) : (<>
            <Link href="/login"><Button variant="ghost" size="sm">Sign in</Button></Link>
            <Link href="/register"><Button size="sm">Get started</Button></Link>
          </>)}
        </nav>
      </div>
    </header>
  );
}