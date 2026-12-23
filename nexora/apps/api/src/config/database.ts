import mongoose from "mongoose";
import env from "./env.js";
import { logger } from "./logger.js";

export async function connectDatabase(uri = env.MONGODB_URI): Promise<typeof mongoose> {
  mongoose.set("strictQuery", true);
  const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  logger.info(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}
export async function disconnectDatabase() {
  await mongoose.disconnect();
}
export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
