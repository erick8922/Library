import { HttpError } from "./errors";
import type { PaginatedResponse } from "./types";

export function parseId(value: unknown): number {
  const id =
    typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new HttpError(400, "Invalid ID. It must be a positive whole number.");
  }
  return id;
}

export function optionalId(value: unknown): number | null {
  const text = queryString(value);
  return text === "" ? null : parseId(text);
}

export function queryString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

// Para hindi maging wildcard ang % at _ na tinype ng user
export function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, "\\$&")}%`;
}

export interface Paging {
  page: number;
  limit: number;
  offset: number;
}

export function parsePaging(query: Record<string, unknown>): Paging {
  const page = Math.max(1, Math.floor(Number(queryString(query.page))) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Math.floor(Number(queryString(query.limit))) || 10)
  );
  return { page, limit, offset: (page - 1) * limit };
}

export function paginated<T>(
  data: T[],
  total: number,
  paging: Paging
): PaginatedResponse<T> {
  return {
    data,
    page: paging.page,
    limit: paging.limit,
    total,
    total_pages: Math.max(1, Math.ceil(total / paging.limit)),
  };
}

// ---------- Dates (YYYY-MM-DD) ----------
function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function today(): string {
  return formatDate(new Date());
}

export function addDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}