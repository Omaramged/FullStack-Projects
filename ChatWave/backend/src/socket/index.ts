import { Server, Socket } from "socket.io";
import { verifyToken } from "../utils/jwt";
import { User } from "../models/User";
import { Conversation } from "../models/Conversation";
import { Message } from "../models/Message";
import * as chat from "../services/chatService";
import { addSocket, removeSocket } from "./presence";

interface SocketUser { id: string; }
type S = Socket & { user?: SocketUser };

async function authSocket(socket: S): Promise<boolean> {
  const authToken = (socket.handshake.auth?.token as string | undefined) ?? undefined;
  const header = socket.handshake.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const cookie = socket.handshake.headers.cookie;
  let cookieToken: string | undefined;
  if (!authToken && !bearer && cookie) {
    const m = cookie.split(";").map((s) => s.trim()).find((s) => s.startsWith("token="));
    if (m) cookieToken = decodeURIComponent(m.slice(6));
  }
  const token = authToken ?? bearer ?? cookieToken;
  if (!token) return false;
  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub).select("_id");
    if (!user) return false;
    socket.user = { id: user._id.toString() };
    return true;
  } catch { return false; }
}

export function setupSocket(io: Server) {
  io.use(async (socket: S, next) => {
    const ok = await authSocket(socket);
    if (!ok) { next(new Error("Unauthorized")); return; }
    next();
  });

  io.on("connection", async (socket: S) => {
    const userId = socket.user!.id;
    addSocket(userId, socket.id);
    socket.join(`user:${userId}`);
    await User.findByIdAndUpdate(userId, { lastSeen: new Date() });
    io.emit("user:online", { userId });
    socket.emit("user:status", { online: true });

    socket.on("conversation:join", async (conversationId: string) => {
      const conv = await chat.getConversationForUser(String(conversationId), userId);
      if (conv) socket.join(`conv:${conversationId}`);
    });
    socket.on("conversation:leave", (conversationId: string) => { socket.leave(`conv:${conversationId}`); });

    socket.on("typing:start", (conversationId: string) => { socket.to(`conv:${conversationId}`).emit("typing:start", { conversationId, userId }); });
    socket.on("typing:stop", (conversationId: string) => { socket.to(`conv:${conversationId}`).emit("typing:stop", { conversationId, userId }); });

    socket.on("message:send", async (payload: { conversationId: string; content?: string; type?: string; attachments?: { url: string; name: string; size: number; mimeType: string }[]; tempId?: string }, ack?: (r: unknown) => void) => {
      try {
        const msg = await chat.createMessage(payload.conversationId, userId, { content: payload.content, type: payload.type, attachments: payload.attachments });
        const populated = await Message.findById(msg._id).populate("sender", "name username avatar");
        io.to(`conv:${payload.conversationId}`).emit("message:new", { message: populated, tempId: payload.tempId });
        // delivered to others who are in room + notifications
        const conv = await Conversation.findById(payload.conversationId).select("participants");
        for (const pid of conv?.participants ?? []) {
          const uid = pid.toString();
          if (uid !== userId) {
            io.to(`user:${uid}`).emit("notification:new", { type: "message", conversationId: payload.conversationId, message: populated });
          }
        }
        ack?.({ success: true, message: populated });
      } catch (e) {
        const message = e instanceof Error ? e.message : "Failed to send";
        socket.emit("error", { message });
        ack?.({ success: false, message });
      }
    });

    socket.on("message:read", async (conversationId: string) => {
      await chat.markRead(String(conversationId), userId);
      io.to(`conv:${conversationId}`).emit("message:read", { conversationId, userId, readAt: new Date() });
    });

    socket.on("message:updated", async (payload: { messageId: string; content: string }) => {
      const msg = await Message.findOne({ _id: payload.messageId, sender: userId });
      if (!msg || msg.isDeleted) return;
      msg.content = payload.content; msg.isEdited = true; await msg.save();
      io.to(`conv:${msg.conversationId}`).emit("message:updated", { message: msg });
    });
    socket.on("message:deleted", async (payload: { messageId: string }) => {
      const msg = await Message.findById(payload.messageId);
      if (!msg) return;
      const conv = await Conversation.findById(msg.conversationId);
      if (msg.sender.toString() !== userId && conv?.owner?.toString() !== userId) return;
      msg.isDeleted = true; msg.content = ""; msg.attachments = []; await msg.save();
      io.to(`conv:${msg.conversationId}`).emit("message:deleted", { messageId: payload.messageId, conversationId: msg.conversationId });
    });

    socket.on("disconnect", async () => {
      const nowOffline = removeSocket(userId, socket.id);
      await User.findByIdAndUpdate(userId, { lastSeen: new Date() });
      if (nowOffline) io.emit("user:offline", { userId, lastSeen: new Date() });
    });
  });
}