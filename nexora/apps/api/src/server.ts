import http from "node:http";
import { Server } from "socket.io";
import env, { allowedOrigins } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { logger } from "./config/logger.js";
import { createApp } from "./app.js";
import { registerRealtime } from "./services/realtime.js";
import { ensureAdminAccount } from "./services/adminBootstrap.js";
import { ensureStarterCatalog } from "./services/starterCatalog.js";
import { ensureStarterTrivia } from "./services/starterTrivia.js";

async function main() {
  await connectDatabase();
  // Environment-driven bootstrap: the admin login always works, and a fresh
  // database gets real courses (the Learning centre is never empty).
  await ensureAdminAccount().catch((error) => logger.error({ err: error }, "Admin bootstrap failed"));
  await ensureStarterCatalog().catch((error) => logger.error({ err: error }, "Starter catalogue seed failed"));
  await ensureStarterTrivia().catch((error) => logger.error({ err: error }, "Starter trivia seed failed"));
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
