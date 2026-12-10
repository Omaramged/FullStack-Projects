// In-memory presence: userId -> set of socket ids. Exported for REST status checks.
export const onlineUsers = new Map<string, Set<string>>();
export function addSocket(userId: string, socketId: string) {
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId)!.add(socketId);
}
export function removeSocket(userId: string, socketId: string): boolean {
  const set = onlineUsers.get(userId);
  if (!set) return true;
  set.delete(socketId);
  if (set.size === 0) { onlineUsers.delete(userId); return true; }
  return false;
}
export function isOnline(userId: string) { return onlineUsers.has(userId); }