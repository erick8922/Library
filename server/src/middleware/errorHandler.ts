import type { NextFunction, Request, Response } from "express";
import { HttpError, mysqlErrorCode } from "../errors";
import type { ErrorResponse } from "../types";

export function notFoundHandler(_req: Request, res: Response): void {
  const body: ErrorResponse = {
    error: "The endpoint you requested does not exist.",
  };
  res.status(404).json(body);
}

// Ito ang nag-iisang lugar kung saan ginagawa ang error response.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    const body: ErrorResponse = { error: err.message, fields: err.fields };
    res.status(err.status).json(body);
    return;
  }

  // Sira ang JSON na ipinadala
  if (err instanceof SyntaxError && "body" in err) {
    const body: ErrorResponse = { error: "The data sent was not valid JSON." };
    res.status(400).json(body);
    return;
  }

  const code = mysqlErrorCode(err);
  console.error(err);

  if (code === "ECONNREFUSED" || code === "PROTOCOL_CONNECTION_LOST") {
    const body: ErrorResponse = {
      error: "Cannot reach the database. Please make sure MySQL is running.",
    };
    res.status(500).json(body);
    return;
  }

  const body: ErrorResponse = {
    error: "Something went wrong on the server. Please try again.",
  };
  res.status(500).json(body);
}