import type { ErrorCode } from "@/domain/constants";

export type AppErrorCode =
  | ErrorCode
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_ORIGIN"
  | "VOICE_UNAVAILABLE"
  | "GROUP_EXPIRED"
  | "GROUP_LOCKED"
  | "INTERNAL_ERROR";

export class ServiceError extends Error {
  public readonly code: AppErrorCode;
  public readonly status: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: AppErrorCode,
    status: number,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
