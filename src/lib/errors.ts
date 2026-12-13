import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, string[]>) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required. Please sign in.") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "The requested resource was not found.") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, "CONFLICT");
  }
}

function getPostgresErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const candidate = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof candidate.code === "string") return candidate.code;
  if (candidate.cause && typeof candidate.cause.code === "string") {
    return candidate.cause.code;
  }
  return undefined;
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        ...(err.details ? { details: err.details } : {}),
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.length > 0 ? issue.path.join(".") : "body";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    const primaryMessage = err.issues[0]?.message ?? "Invalid request payload.";
    return NextResponse.json(
      {
        error: primaryMessage,
        code: "VALIDATION_ERROR",
        details: fieldErrors,
      },
      { status: 400 }
    );
  }

  const pgCode = getPostgresErrorCode(err);
  if (pgCode === "23505") {
    return NextResponse.json(
      {
        error: "A record with that unique value already exists.",
        code: "CONFLICT",
      },
      { status: 409 }
    );
  }
  if (pgCode === "22P02") {
    return NextResponse.json(
      {
        error: "Invalid identifier or input format.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }
  if (pgCode === "23514") {
    return NextResponse.json(
      {
        error: "Operation violates a data integrity constraint.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  console.error("[API_ERROR]", err);
  return NextResponse.json(
    {
      error: "An unexpected server error occurred.",
      code: "INTERNAL_SERVER_ERROR",
    },
    { status: 500 }
  );
}

/** Parses a required JSON request body, throwing ValidationError on malformed input. */
export async function parseJsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
}

/** Parses an optional JSON request body; returns undefined when the body is empty. */
export async function parseOptionalJsonBody(req: Request): Promise<unknown> {
  const rawText = await req.text();
  if (rawText.trim().length === 0) return undefined;
  try {
    return JSON.parse(rawText);
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
}
