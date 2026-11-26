import { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { logger } from "../logger";

const formatIssues = (error: z.ZodError) =>
  error.issues.map((issue) => ({
    path: issue.path.join(".") || "(root)",
    message: issue.message,
  }));

/**
 * Parses and REPLACES req.body with the validated data, so controllers always
 * receive trimmed/coerced values (strings -> numbers, defaults applied).
 */
export const validateBody = (schema: z.ZodTypeAny): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      logger.debug({ errors: formatIssues(result.error) }, "validation_failed");
      return res.status(400).json({
        message: "Validation failed",
        code: "VALIDATION_ERROR",
        errors: formatIssues(result.error),
      });
    }
    req.body = result.data;
    next();
  };
};

/** Validates route params and replaces them with coerced values (string -> number). */
export const validateParams = (schema: z.ZodTypeAny): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params ?? {});
    if (!result.success) {
      return res.status(400).json({
        message: "Invalid route parameters",
        code: "VALIDATION_ERROR",
        errors: formatIssues(result.error),
      });
    }
    req.params = result.data as Request["params"];
    next();
  };
};
