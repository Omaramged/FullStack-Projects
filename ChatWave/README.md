# ChatWave — Real-Time Chat Application

ChatWave is a full-stack real-time messaging app: private conversations, group chats, file/image sharing, online presence, typing indicators, and read receipts. Messages are persisted in MongoDB; Socket.IO delivers them live.

## Tech Stack

**Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui, Lucide React, Socket.IO Client, React Hook Form, Zod, TanStack Query, date-fns.

**Backend:** Node.js, Express (TypeScript), MongoDB, Mongoose, Socket.IO, JWT, bcrypt.

**External:** Supabase Storage (avatars/attachments). Frontend/backend are separate apps; no Next.js API routes.

Ports used here: backend `5003`, frontend `3003` (to avoid clashing with other projects in this repo).

## Project Structure

```
ChatWave/
├── backend/src/
│   ├── config/        env, db
│   ├── controllers/   auth, users, conversations, groups, notifications, attachments
│   ├── middleware/    authenticate, validate, errorHandler
│   ├── models/        User, Conversation, Message, Notification, ConversationSettings
│   ├── routes/        authRoutes, userRoutes, conversationRoutes, groupRoutes, notificationRoutes, attachmentRoutes
│   ├── services/      chatService (membership, create/find, unread, markRead)
│   ├── socket/        index (auth, rooms, messaging, typing, presence), presence map
│   └── utils/         jwt, password, apiResponse, asyncHandler
└── frontend/src/
    ├── app/           /, /login, /register, /chat, /profile
    ├── components/    navbar, providers (auth, query), ui (shadcn)
    ├── lib/           socket client, utils
    └── services/      api, auth, chat
```

## Features

- Auth: register/login/logout, JWT (HttpOnly cookie + Bearer for socket), edit profile, change password, profile image.
- User search by name/username with online status; start private chats (deduplicated per pair).
- Real-time messaging: save-then-broadcast, rooms, join/leave validation, Enter to send / Shift+Enter newline, chronological order, paginated history.
- Presence: multi-tab aware (in-memory map), `user:online/offline/status`, `lastSeen`.
- Typing indicator with debounce (not persisted).
- Message status: sent → delivered → read (`readBy`), unread counts, mark-read on open.
- Groups: create, edit (owner), add/remove members, transfer owner, leave; participants-only access.
- Edit/delete messages (own or group-owner moderation), edited/deleted indicators.
- Attachments: validated upload (type/size) to Supabase Storage; images inline, other files downloadable.
- Conversation settings per user: pin, mute, archive, hide; conversation search; unread filter.
- Message search within a conversation.
- Notifications (new message, added to group) via REST + Socket.IO; mark read / read-all.
- Responsive layout: list on mobile, chat pane with back button.

## Getting Started

### Backend
```bash
cd backend
npm install
cp .env.example .env.local   # set MONGODB_URI, JWT_SECRET, SUPABASE_*, FRONTEND_URL
npm run dev                  # http://localhost:5003 (Express + Socket.IO)
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SOCKET_URL, NEXT_PUBLIC_APP_URL
npm run dev -- -p 3003       # http://localhost:3003
```

Register two users (e.g. in two browsers / incognito) to test real-time chat.

## Environment Variables

**Backend:** `PORT`, `MONGODB_URI`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_STORAGE_BUCKET`, `FRONTEND_URL`.

**Frontend:** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

> Note: Supabase deprecated anon/service_role keys — this project uses the publishable/secret names. Never expose the secret key on the frontend.

## API (selected)

- Auth: `POST /api/auth/register|login|logout`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/change-password`
- Users: `GET /api/users/search`, `GET /api/users/:id`, `GET /api/users/:id/status`
- Conversations: `GET|POST /api/conversations`, `GET|PUT|DELETE /api/conversations/:id`
- Messages: `GET|POST /api/conversations/:id/messages`, `GET .../messages/search`, `PUT|DELETE /api/messages/:id`
- Groups: `POST /api/groups`, `PUT /api/groups/:id`, `POST /api/groups/:id/members`, `DELETE /api/groups/:id/members/:userId`, `POST /api/groups/:id/leave`
- Notifications: `GET /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all`
- Attachments: `POST /api/attachments` (multipart `file`)

Socket.IO events: `conversation:join/leave`, `message:send/new/updated/deleted/read`, `typing:start/stop`, `user:online/offline/status`, `notification:new`.

## Security Notes

- Sender identity always comes from the authenticated JWT/socket — never from client-sent IDs.
- Only conversation participants can join rooms, read, or send.
- Ownership checked before edit/delete; group roles checked for moderation.
- Passwords bcrypt-hashed; private data never returned in search/profile payloads.

## Verification

- Backend: `npm run typecheck` / `npm run build` pass.
- Frontend: `npm run build` passes (`/`, `/login`, `/register`, `/chat`, `/profile`).

## License

MIT