import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ServiceError, type AppErrorCode } from "@/services/errors";

export function jsonError(
  status: number,
  code: AppErrorCode,
  message: string,
  details?: Record<string, unknown>,
  headers?: HeadersInit,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status, headers },
  );
}

export function handleRouteError(err: unknown): NextResponse {
  if (err instanceof ServiceError) {
    return jsonError(err.status, err.code, err.message, err.details);
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message,
    }));
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Invalid request input. Check the fields and try again.",
      { issues: details },
    );
  }
  console.error(
    JSON.stringify({
      level: "error",
      event: "unhandled_route_error",
      name: err instanceof Error ? err.name : "UnknownError",
    }),
  );
  return jsonError(
    500,
    "INTERNAL_ERROR",
    "Something went wrong. Please try again.",
  );
}
