import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";
import { badRequest } from "../utils/response.js";

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return next(badRequest("Validation failed", result.error.flatten().fieldErrors));
    req.body = result.data;
    next();
  };
}
export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) return next(badRequest("Validation failed", result.error.flatten().fieldErrors));
    Object.assign(req.query, result.data as Record<string, unknown>);
    next();
  };
}
