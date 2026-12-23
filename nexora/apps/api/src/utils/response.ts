import type { Response } from "express";
import type { ApiEnvelope, PaginatedEnvelope } from "@nexora/shared";

export function send<T>(res: Response, data: T, status = 200): Response {
  return res.status(status).json({ success: true, data } as ApiEnvelope<T>);
}
export function sendPaginated<T>(res: Response, data: T[], meta: { page: number; limit: number; total: number }): Response {
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));
  return res.status(200).json({ success: true, data, meta: { ...meta, totalPages } } as PaginatedEnvelope<T>);
}
export function paginateQuery<T extends Record<string, unknown>>(query: T, page: number, limit: number) {
  return { ...query, skip: (page - 1) * limit, limit };
}
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}
export const badRequest = (msg: string, details?: unknown) => new ApiError(400, "BAD_REQUEST", msg, details);
export const unauthorized = (msg = "Authentication required") => new ApiError(401, "UNAUTHORIZED", msg);
export const forbidden = (msg = "Insufficient permissions") => new ApiError(403, "FORBIDDEN", msg);
export const notFound = (msg = "Resource not found") => new ApiError(404, "NOT_FOUND", msg);
export const conflict = (msg: string) => new ApiError(409, "CONFLICT", msg);
export const serviceUnavailable = (msg: string, code = "SERVICE_NOT_CONFIGURED") => new ApiError(503, code, msg);
