import pino from "pino";
import env from "./env.js";

export const logger = pino({
  level: env.NODE_ENV === "production" ? "info" : "debug",
  transport: env.NODE_ENV === "production" ? undefined : { target: "pino/file", options: { destination: 1 } },
  redact: ["req.headers.authorization", "req.headers.cookie", "res.headers['set-cookie']"],
});
