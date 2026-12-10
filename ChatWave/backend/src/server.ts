import { createServer } from "http";
import { env } from "./config/env";
import { connectDatabase } from "./config/db";
import app from "./app";
async function start() {
  await connectDatabase();
  const server = createServer(app);
  server.listen(env.PORT, () => console.log(`ChatWave API running on http://localhost:${env.PORT}`));
}
start().catch((e) => { console.error("Failed to start:", e); process.exit(1); });