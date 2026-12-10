# ChatWave Frontend

Next.js (App Router, TypeScript) frontend for ChatWave — real-time chat UI with Socket.IO, TanStack Query, and shadcn/ui.

## Run

```bash
npm install
cp .env.example .env.local
npm run dev -- -p 3003
```

See the project root `../README.md` for full setup, env vars, and API/socket documentation.

## Key env vars

- `NEXT_PUBLIC_API_URL` — backend REST base (default `http://localhost:5003/api`)
- `NEXT_PUBLIC_SOCKET_URL` — Socket.IO server URL (default `http://localhost:5003`)
- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (publishable key only; the secret key lives on the backend)
