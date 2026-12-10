import { createServer } from "http";
import { Server } from "socket.io";
import { env } from "./config/env";
import { connectDatabase } from "./config/db";
import app from "./app";
import { setupSocket } from "./socket/index";
async function start() {
  await connectDatabase();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: env.FRONTEND_URL, credentials: true },
  });
  setupSocket(io);
  httpServer.listen(env.PORT, () => console.log(`ChatWave API + Socket.IO running on http://localhost:${env.PORT}`));
}
start().catch((e) => { console.error("Failed to start:", e); process.exit(1); });