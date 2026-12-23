import http from "node:http";
import { Server } from "socket.io";
import env, { allowedOrigins } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { logger } from "./config/logger.js";
import { createApp } from "./app.js";
import { registerRealtime } from "./services/realtime.js";

async function main() {
  await connectDatabase();
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: allowedOrigins.length ? allowedOrigins : true, credentials: true } });
  // Prompt 3: authenticated, room-authorized realtime (world chat, group rooms,
  // presence, realtime notifications). Every connection is verified against a
  // JWT and every room join is authorized server-side before joining.
  registerRealtime(io);
  server.listen(env.PORT, "0.0.0.0", () => logger.info(`Nexora API listening on :${env.PORT}`));
  const shutdown = async () => { server.close(); process.exit(0); };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
main().catch((err) => { logger.error(err); process.exit(1); });
