"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/providers/auth-provider";
import { getSocket } from "@/lib/socket";
import * as chatApi from "@/services/chat";
import type { Conversation, Message, ChatUser } from "@/services/chat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, Send, Paperclip, ArrowLeft, Users, Bell, Pin, VolumeX, Archive, Trash2, LogOut, Plus, Check, CheckCheck } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

function initials(name?: string) { return (name ?? "?").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase(); }
function senderOf(m: Message): ChatUser | null { return typeof m.sender === "object" ? m.sender : null; }
function otherUser(c: Conversation, myId: string): ChatUser | undefined { return c.participants.find((p) => p._id !== myId); }
function convTitle(c: Conversation, myId: string) { return c.type === "group" ? (c.groupName || "Group") : (otherUser(c, myId)?.name ?? "User"); }

export default function ChatPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const myId = user?.id ?? (user as unknown as { _id?: string } | null)?._id ?? "";

  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [userResults, setUserResults] = useState<ChatUser[]>([]);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [msgSearch, setMsgSearch] = useState("");
  const [msgResults, setMsgResults] = useState<Message[]>([]);
  const [showGroup, setShowGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [editing, setEditing] = useState<Message | null>(null);
  const [editText, setEditText] = useState("");
  const [notifs, setNotifs] = useState<chatApi.NotificationItem[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [connected, setConnected] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const convQ = useQuery({ queryKey: ["conversations"], queryFn: () => chatApi.listConversations().then((r) => r.data), enabled: !!user });
  const conversations: Conversation[] = convQ.data ?? [];
  const active = conversations.find((c) => c._id === activeId) ?? null;

  const msgQ = useQuery({ queryKey: ["messages", activeId], queryFn: () => chatApi.listMessages(activeId!).then((r) => r.data), enabled: !!activeId && !!user });
  const messages: Message[] = msgQ.data ?? [];

  useEffect(() => { if (loading && !user) return; if (!loading && !user) router.replace("/login"); }, [user, loading, router]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length, typingUser]);

  // Socket setup
  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onNew = (payload: { message: Message }) => {
      const msg = payload.message;
      qc.setQueryData<Message[]>(["messages", msg.conversationId], (old) => {
        const list = old ?? [];
        if (list.some((m) => m._id === msg._id)) return list;
        return [...list, msg];
      });
      qc.invalidateQueries({ queryKey: ["conversations"] });
    };
    const onUpdated = (payload: { message: Message }) => {
      qc.setQueryData<Message[]>(["messages", payload.message.conversationId], (old) => (old ?? []).map((m) => (m._id === payload.message._id ? payload.message : m)));
    };
    const onDeleted = (payload: { messageId: string; conversationId: string }) => {
      qc.setQueryData<Message[]>(["messages", payload.conversationId], (old) => (old ?? []).map((m) => (m._id === payload.messageId ? { ...m, isDeleted: true, content: "", attachments: [] } : m)));
    };
    const onTypingStart = (p: { conversationId: string; userId: string }) => { if (p.conversationId === activeId) setTypingUser(p.userId); };
    const onTypingStop = (p: { conversationId: string }) => { if (p.conversationId === activeId) setTypingUser(null); };
    const onRead = () => { qc.invalidateQueries({ queryKey: ["messages", activeId] }); qc.invalidateQueries({ queryKey: ["conversations"] }); };
    const onOnline = (p: { userId: string }) => setOnlineIds((s) => new Set(s).add(p.userId));
    const onOffline = (p: { userId: string }) => setOnlineIds((s) => { const n = new Set(s); n.delete(p.userId); return n; });
    const onNotif = () => { chatApi.listNotifications().then((r) => setNotifs(r.data)).catch(() => {}); qc.invalidateQueries({ queryKey: ["conversations"] }); };

    socket.on("connect", onConnect); socket.on("disconnect", onDisconnect);
    socket.on("message:new", onNew); socket.on("message:updated", onUpdated); socket.on("message:deleted", onDeleted);
    socket.on("typing:start", onTypingStart); socket.on("typing:stop", onTypingStop);
    socket.on("message:read", onRead); socket.on("user:online", onOnline); socket.on("user:offline", onOffline);
    socket.on("notification:new", onNotif);
    chatApi.listNotifications().then((r) => setNotifs(r.data)).catch(() => {});
    return () => {
      socket.off("connect", onConnect); socket.off("disconnect", onDisconnect);
      socket.off("message:new", onNew); socket.off("message:updated", onUpdated); socket.off("message:deleted", onDeleted);
      socket.off("typing:start", onTypingStart); socket.off("typing:stop", onTypingStop);
      socket.off("message:read", onRead); socket.off("user:online", onOnline); socket.off("user:offline", onOffline);
      socket.off("notification:new", onNotif);
    };
  }, [user, activeId, qc]);

  // Join active conversation + mark read
  useEffect(() => {
    if (!activeId || !user) return;
    const socket = getSocket();
    socket.emit("conversation:join", activeId);
    socket.emit("message:read", activeId);
    return () => { socket.emit("conversation:leave", activeId); };
  }, [activeId, user, connected]);

  const doSearchUsers = async (q: string) => {
    setSearchQ(q);
    if (!q.trim()) { setUserResults([]); return; }
    try { const r = await chatApi.searchUsers(q); setUserResults(r.data); } catch { setUserResults([]); }
  };
  const openPrivate = async (u: ChatUser) => {
    const res = await chatApi.createPrivate(u._id);
    await qc.invalidateQueries({ queryKey: ["conversations"] });
    setActiveId(res.data._id); setSearchQ(""); setUserResults([]);
  };
  const send = async () => {
    const text = draft.trim();
    if (!text || !activeId) return;
    const socket = getSocket();
    socket.emit("typing:stop", activeId);
    socket.emit("message:send", { conversationId: activeId, content: text, type: "text" }, (ack: { success: boolean }) => { if (ack?.success) { /* server broadcasts */ } });
    setDraft("");
    setTimeout(() => qc.invalidateQueries({ queryKey: ["messages", activeId] }), 300);
  };
  const onDraftChange = (v: string) => {
    setDraft(v);
    if (!activeId) return;
    const socket = getSocket();
    socket.emit("typing:start", activeId);
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => socket.emit("typing:stop", activeId), 1500);
  };
  const onFile = async (file: File) => {
    if (!activeId) return;
    if (file.size > 10 * 1024 * 1024) { alert("File too large (max 10MB)"); return; }
    try {
      const up = await chatApi.uploadAttachment(file);
      getSocket().emit("message:send", { conversationId: activeId, content: file.name, type: file.type.startsWith("image/") ? "image" : "file", attachments: [up.data] });
      setTimeout(() => qc.invalidateQueries({ queryKey: ["messages", activeId] }), 300);
    } catch (e) { alert(e instanceof Error ? e.message : "Upload failed"); }
  };
  const doMsgSearch = async () => {
    if (!activeId || !msgSearch.trim()) { setMsgResults([]); return; }
    try { const r = await chatApi.searchMessages(activeId, msgSearch); setMsgResults(r.data); } catch { setMsgResults([]); }
  };
  const createGroup = async () => {
    if (!groupName.trim() || groupMembers.length === 0) return;
    await chatApi.createGroup(groupName, groupMembers);
    setShowGroup(false); setGroupName(""); setGroupMembers([]);
    await qc.invalidateQueries({ queryKey: ["conversations"] });
  };
  const toggleSetting = async (c: Conversation, key: "isPinned" | "isMuted" | "isArchived") => {
    await chatApi.updateConversationSettings(c._id, { [key]: !(c.settings?.[key] ?? false) });
    qc.invalidateQueries({ queryKey: ["conversations"] });
  };

  if (loading) return <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">Loading...</div>;
  if (!user) return null;

  const visibleConvs = conversations.filter((c) => !unreadOnly || (c.unreadCount ?? 0) > 0);
  const typingName = (() => { if (!typingUser || !active) return null; const u = active.participants.find((p) => p._id === typingUser); return u?.name ?? "Someone"; })();
  const unreadNotif = notifs.filter((n) => !n.isRead).length;

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden">
      {/* Sidebar */}
      <aside className={`${activeId ? "hidden md:flex" : "flex"} w-full md:w-80 flex-col border-r`}>
        <div className="p-4 space-y-3 border-b">
          <div className="flex items-center justify-between">
            <h1 className="font-bold text-lg">Chats</h1>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" onClick={() => setShowNotifs(true)} className="relative"><Bell className="h-5 w-5" />{unreadNotif > 0 && <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-[10px]">{unreadNotif}</Badge>}</Button>
              <Button variant="ghost" size="icon" onClick={() => setShowGroup(true)}><Plus className="h-5 w-5" /></Button>
            </div>
          </div>
          <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search users..." value={searchQ} onChange={(e) => doSearchUsers(e.target.value)} /></div>
          {searchQ && (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {userResults.length === 0 ? <p className="text-sm text-muted-foreground px-2">No users found</p> : userResults.map((u) => (
                <button key={u._id} onClick={() => openPrivate(u)} className="w-full flex items-center gap-2 p-2 rounded-md hover:bg-muted text-left">
                  <Avatar className="h-8 w-8"><AvatarImage src={u.avatar} /><AvatarFallback>{initials(u.name)}</AvatarFallback></Avatar>
                  <span className="flex-1 min-w-0"><span className="block text-sm font-medium truncate">{u.name}</span><span className="block text-xs text-muted-foreground truncate">@{u.username}</span></span>
                  <span className={`h-2 w-2 rounded-full ${u.isOnline || onlineIds.has(u._id) ? "bg-green-500" : "bg-muted-foreground/40"}`} />
                </button>
              ))}
            </div>
          )}
          <button onClick={() => setUnreadOnly((v) => !v)} className="text-xs text-muted-foreground hover:text-foreground">{unreadOnly ? "Show all" : "Unread only"}</button>
          {!connected && <p className="text-xs text-amber-600">Reconnecting...</p>}
        </div>
        <div className="flex-1 overflow-y-auto">
          {convQ.isLoading ? <p className="p-4 text-sm text-muted-foreground">Loading conversations...</p> : visibleConvs.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No conversations yet.<br />Search for a user to start chatting.</div>
          ) : visibleConvs.map((c) => {
            const other = otherUser(c, myId);
            const isOnline = c.type === "private" && (other?.isOnline || (other && onlineIds.has(other._id)));
            const lm = typeof c.lastMessage === "object" ? c.lastMessage : undefined;
            return (
              <button key={c._id} onClick={() => setActiveId(c._id)} className={`w-full flex gap-3 p-3 text-left hover:bg-muted/60 ${activeId === c._id ? "bg-muted" : ""}`}>
                <div className="relative shrink-0">
                  <Avatar className="h-11 w-11"><AvatarImage src={c.type === "group" ? c.groupImage : other?.avatar} /><AvatarFallback>{initials(convTitle(c, myId))}</AvatarFallback></Avatar>
                  {isOnline && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 border-2 border-background" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2"><span className="font-medium text-sm truncate">{convTitle(c, myId)}</span><span className="text-[11px] text-muted-foreground shrink-0">{c.updatedAt ? formatDistanceToNow(new Date(c.updatedAt), { addSuffix: true }) : ""}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-xs text-muted-foreground truncate">{lm?.isDeleted ? "Message deleted" : (lm?.content || "No messages yet")}</span>
                    {(c.unreadCount ?? 0) > 0 && <Badge className="h-5 min-w-5 px-1 flex items-center justify-center text-[10px] shrink-0">{c.unreadCount}</Badge>}</div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Chat area */}
      <section className={`${activeId ? "flex" : "hidden md:flex"} flex-1 flex-col min-w-0`}>
        {!active ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground p-6 text-center">Select a conversation or search for a user to start chatting.</div>
        ) : (<>
          <header className="flex items-center gap-3 p-3 border-b">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setActiveId(null)}><ArrowLeft className="h-5 w-5" /></Button>
            <Avatar className="h-10 w-10"><AvatarImage src={active.type === "group" ? active.groupImage : otherUser(active, myId)?.avatar} /><AvatarFallback>{initials(convTitle(active, myId))}</AvatarFallback></Avatar>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm truncate">{convTitle(active, myId)}</p>
              <p className="text-xs text-muted-foreground">{active.type === "group" ? `${active.participants.length} members` : (otherUser(active, myId)?.isOnline || onlineIds.has(otherUser(active, myId)?._id ?? "") ? "Online" : otherUser(active, myId)?.lastSeen ? `Last seen ${formatDistanceToNow(new Date(otherUser(active, myId)!.lastSeen!), { addSuffix: true })}` : "Offline")}</p>
            </div>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" title="Pin" onClick={() => toggleSetting(active, "isPinned")}><Pin className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" title="Mute" onClick={() => toggleSetting(active, "isMuted")}><VolumeX className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" title="Archive" onClick={() => toggleSetting(active, "isArchived")}><Archive className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" title="Delete conversation" onClick={async () => { if (confirm("Hide this conversation?")) { await chatApi.hideConversation(active._id); setActiveId(null); qc.invalidateQueries({ queryKey: ["conversations"] }); } }}><Trash2 className="h-4 w-4" /></Button>
              {active.type === "group" && <Button variant="ghost" size="icon" title="Leave group" onClick={async () => { if (confirm("Leave this group?")) { await chatApi.leaveGroup(active._id); setActiveId(null); qc.invalidateQueries({ queryKey: ["conversations"] }); } }}><LogOut className="h-4 w-4" /></Button>}
            </div>
          </header>

          <div className="px-3 py-2 border-b flex gap-2">
            <Input placeholder="Search messages..." value={msgSearch} onChange={(e) => setMsgSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doMsgSearch()} className="h-8 text-sm" />
            <Button size="sm" variant="outline" onClick={doMsgSearch}>Search</Button>
          </div>
          {msgResults.length > 0 && (
            <div className="px-3 py-2 border-b max-h-40 overflow-y-auto space-y-1">
              {msgResults.map((m) => (<button key={m._id} onClick={() => setMsgResults([])} className="block w-full text-left text-xs p-2 rounded hover:bg-muted"><span className="font-medium">{senderOf(m)?.name}:</span> {m.content} <span className="text-muted-foreground">{format(new Date(m.createdAt), "MMM d, HH:mm")}</span></button>))}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {msgQ.isLoading ? <p className="text-sm text-muted-foreground text-center">Loading messages...</p> : messages.length === 0 ? <p className="text-sm text-muted-foreground text-center py-8">No messages yet. Say hello!</p> : messages.map((m) => {
              const mine = (typeof m.sender === "object" ? m.sender._id : m.sender) === myId;
              const read = (m.readBy ?? []).length > 1 || m.status === "read";
              return (
                <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"} group`}>
                  <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-muted rounded-bl-sm"}`}>
                    {!mine && <p className="text-[11px] font-medium opacity-70 mb-0.5">{senderOf(m)?.name}</p>}
                    {m.isDeleted ? <span className="italic opacity-70">This message was deleted</span> : (<>
                      {m.attachments?.map((a, i) => a.mimeType.startsWith("image/") ? (<img key={i} src={a.url} alt={a.name} className="rounded-md max-h-56 mb-1" />) : (<a key={i} href={a.url} target="_blank" rel="noreferrer" className="underline block mb-1">{a.name} ({Math.round(a.size / 1024)} KB)</a>))}
                      {m.content && <span className="whitespace-pre-wrap break-words">{m.content}</span>}
                    </>)}
                    <div className={`flex items-center gap-1 justify-end mt-1 text-[10px] ${mine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                      <span>{format(new Date(m.createdAt), "HH:mm")}</span>
                      {m.isEdited && <span>· edited</span>}
                      {mine && (read ? <CheckCheck className="h-3.5 w-3.5 text-sky-300" /> : <Check className="h-3.5 w-3.5" />)}
                    </div>
                    {mine && !m.isDeleted && (
                      <div className="hidden group-hover:flex gap-2 mt-1 justify-end">
                        <button onClick={() => { setEditing(m); setEditText(m.content); }} className="text-[10px] underline">Edit</button>
                        <button onClick={async () => { if (confirm("Delete message?")) { await chatApi.deleteMessage(m._id); getSocket().emit("message:deleted", { messageId: m._id }); qc.invalidateQueries({ queryKey: ["messages", activeId] }); } }} className="text-[10px] underline">Delete</button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {typingName && <p className="text-xs text-muted-foreground italic">{typingName} is typing...</p>}
            <div ref={bottomRef} />
          </div>

          {editing && (
            <div className="px-3 py-2 border-t flex gap-2 items-center">
              <Input value={editText} onChange={(e) => setEditText(e.target.value)} onKeyDown={async (e) => { if (e.key === "Enter" && editing) { await chatApi.editMessage(editing._id, editText); getSocket().emit("message:updated", { messageId: editing._id, content: editText }); setEditing(null); qc.invalidateQueries({ queryKey: ["messages", activeId] }); } }} autoFocus />
              <Button size="sm" onClick={async () => { if (!editing) return; await chatApi.editMessage(editing._id, editText); getSocket().emit("message:updated", { messageId: editing._id, content: editText }); setEditing(null); qc.invalidateQueries({ queryKey: ["messages", activeId] }); }}>Save</Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            </div>
          )}

          <div className="p-3 border-t flex items-end gap-2">
            <input ref={fileRef} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
            <Button variant="ghost" size="icon" onClick={() => fileRef.current?.click()}><Paperclip className="h-5 w-5" /></Button>
            <textarea value={draft} onChange={(e) => onDraftChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Type a message..." rows={1} className="flex-1 resize-none rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring max-h-32" />
            <Button size="icon" onClick={send} disabled={!draft.trim()}><Send className="h-5 w-5" /></Button>
          </div>
        </>)}
      </section>

      {/* Group create dialog */}
      <Dialog open={showGroup} onOpenChange={setShowGroup}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create group</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Group name" value={groupName} onChange={(e) => setGroupName(e.target.value)} />
            <GroupMemberPicker selected={groupMembers} onToggle={(id) => setGroupMembers((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id])} />
            <Button onClick={createGroup} disabled={!groupName.trim() || groupMembers.length === 0} className="w-full">Create group</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Notifications dialog */}
      <Dialog open={showNotifs} onOpenChange={setShowNotifs}>
        <DialogContent>
          <DialogHeader><DialogTitle className="flex items-center justify-between">Notifications <Button size="sm" variant="outline" onClick={async () => { await chatApi.markAllNotificationsRead(); setNotifs((ns) => ns.map((n) => ({ ...n, isRead: true }))); }}>Mark all read</Button></DialogTitle></DialogHeader>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {notifs.length === 0 ? <p className="text-sm text-muted-foreground">No notifications</p> : notifs.map((n) => (
              <button key={n._id} onClick={async () => { await chatApi.markNotificationRead(n._id); setNotifs((ns) => ns.map((x) => x._id === n._id ? { ...x, isRead: true } : x)); if (n.relatedConversation) { setActiveId(n.relatedConversation); setShowNotifs(false); } }} className={`w-full text-left p-2 rounded-md text-sm ${!n.isRead ? "bg-muted font-medium" : ""}`}>{n.content}<span className="block text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</span></button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GroupMemberPicker({ selected, onToggle }: { selected: string[]; onToggle: (id: string) => void }) {
  const [q, setQ] = useState(""); const [results, setResults] = useState<ChatUser[]>([]);
  const search = async (v: string) => { setQ(v); if (!v.trim()) { setResults([]); return; } try { const r = await chatApi.searchUsers(v); setResults(r.data); } catch { setResults([]); } };
  return (
    <div className="space-y-2">
      <Input placeholder="Search users to add..." value={q} onChange={(e) => search(e.target.value)} />
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {results.map((u) => (
          <label key={u._id} className="flex items-center gap-2 p-2 rounded hover:bg-muted cursor-pointer text-sm">
            <input type="checkbox" checked={selected.includes(u._id)} onChange={() => onToggle(u._id)} />
            <Avatar className="h-7 w-7"><AvatarImage src={u.avatar} /><AvatarFallback>{initials(u.name)}</AvatarFallback></Avatar>
            <span>{u.name} <span className="text-muted-foreground">@{u.username}</span></span>
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {selected.length} selected</p>
    </div>
  );
}