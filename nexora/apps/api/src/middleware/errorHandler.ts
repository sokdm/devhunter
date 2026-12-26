import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { ApiError } from "../utils/response.js";
import { logger } from "../config/logger.js";

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  if ((err as Error & { status?: number }).status === 413) {
    return res.status(413).json({ success: false, error: { code: "PAYLOAD_TOO_LARGE", message: err.message } });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: { code: "BAD_REQUEST", message: "Validation failed", details: err.flatten().fieldErrors },
    });
  }
  if (err instanceof ApiError) {
    return res.status(err.status).json({ success: false, error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } });
  }
  // Mongoose duplicate key
  if ((err as { code?: number }).code === 11000) {
    return res.status(409).json({ success: false, error: { code: "CONFLICT", message: "A record with these details already exists" } });
  }
  if (err.name === "CastError") {
    return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Resource not found" } });
  }
  logger.error({ err }, "Unhandled error");
  return res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Internal server error" } });
}
export function notFoundHandler(_req: Request, res: Response) {
  return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Route not found" } });
}
