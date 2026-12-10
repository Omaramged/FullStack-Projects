import { apiFetch } from "./api";
export interface ChatUser { _id: string; name: string; username: string; avatar?: string; bio?: string; lastSeen?: string; isOnline?: boolean; }
export interface Attachment { url: string; name: string; size: number; mimeType: string; }
export interface Message { _id: string; conversationId: string; sender: ChatUser | string; content: string; type: string; attachments?: Attachment[]; status?: string; readBy?: string[]; isEdited?: boolean; isDeleted?: boolean; createdAt: string; }
export interface Conversation { _id: string; type: "private" | "group"; groupName?: string; groupImage?: string; participants: ChatUser[]; owner?: string | { _id: string }; lastMessage?: Message | string; unreadCount?: number; settings?: { isPinned?: boolean; isMuted?: boolean; isArchived?: boolean; isHidden?: boolean } | null; createdAt: string; updatedAt: string; }
export interface NotificationItem { _id: string; type: string; content: string; relatedConversation?: string; isRead: boolean; createdAt: string; }

export async function searchUsers(q: string) { return apiFetch<{ success: boolean; data: ChatUser[] }>(`/users/search?q=${encodeURIComponent(q)}`); }
export async function getUser(id: string) { return apiFetch<{ success: boolean; data: ChatUser }>(`/users/${id}`); }
export async function listConversations() { return apiFetch<{ success: boolean; data: Conversation[] }>("/conversations"); }
export async function createPrivate(userId: string) { return apiFetch<{ success: boolean; data: Conversation }>("/conversations", { method: "POST", body: JSON.stringify({ userId }) }); }
export async function listMessages(conversationId: string, page = 1, limit = 30) { return apiFetch<{ success: boolean; data: Message[] }>(`/conversations/${conversationId}/messages?page=${page}&limit=${limit}`); }
export async function sendMessage(conversationId: string, data: { content?: string; type?: string; attachments?: Attachment[] }) { return apiFetch(`/conversations/${conversationId}/messages`, { method: "POST", body: JSON.stringify(data) }); }
export async function searchMessages(conversationId: string, q: string) { return apiFetch<{ success: boolean; data: Message[] }>(`/conversations/${conversationId}/messages/search?q=${encodeURIComponent(q)}`); }
export async function editMessage(id: string, content: string) { return apiFetch(`/messages/${id}`, { method: "PUT", body: JSON.stringify({ content }) }); }
export async function deleteMessage(id: string) { return apiFetch(`/messages/${id}`, { method: "DELETE" }); }
export async function updateConversationSettings(id: string, data: Record<string, boolean>) { return apiFetch(`/conversations/${id}`, { method: "PUT", body: JSON.stringify(data) }); }
export async function hideConversation(id: string) { return apiFetch(`/conversations/${id}`, { method: "DELETE" }); }
export async function createGroup(groupName: string, participantIds: string[]) { return apiFetch(`/groups`, { method: "POST", body: JSON.stringify({ groupName, participantIds }) }); }
export async function updateGroup(id: string, data: Record<string, unknown>) { return apiFetch(`/groups/${id}`, { method: "PUT", body: JSON.stringify(data) }); }
export async function addGroupMembers(id: string, userIds: string[]) { return apiFetch(`/groups/${id}/members`, { method: "POST", body: JSON.stringify({ userIds }) }); }
export async function removeGroupMember(id: string, userId: string) { return apiFetch(`/groups/${id}/members/${userId}`, { method: "DELETE" }); }
export async function leaveGroup(id: string) { return apiFetch(`/groups/${id}/leave`, { method: "POST" }); }
export async function listNotifications() { return apiFetch<{ success: boolean; data: NotificationItem[] }>("/notifications"); }
export async function markNotificationRead(id: string) { return apiFetch(`/notifications/${id}/read`, { method: "PUT" }); }
export async function markAllNotificationsRead() { return apiFetch("/notifications/read-all", { method: "PUT" }); }
export async function uploadAttachment(file: File) {
  const fd = new FormData(); fd.append("file", file);
  return apiFetch<{ success: boolean; data: Attachment }>("/attachments", { method: "POST", body: fd });
}