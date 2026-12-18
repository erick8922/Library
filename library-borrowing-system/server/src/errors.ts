import type { RequestHandler, Request, Response } from "express";
import type { FieldErrors } from "./types";

// Ihahagis ito sa kahit anong route; ang error middleware ang gagawa ng response.
export class HttpError extends Error {
  readonly status: number;
  readonly fields?: FieldErrors;

  constructor(status: number, message: string, fields?: FieldErrors) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

// Ipinapasa ang error ng async route sa error middleware.
export function asyncHandler(
  fn: (req: Request, res: Response) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    fn(req, res).catch(next);
  };
}

// Kinukuha ang code ng MySQL error (hal. ER_DUP_ENTRY) nang walang `any`.
export function mysqlErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}