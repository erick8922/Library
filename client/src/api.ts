import type {
  Book,
  BookInput,
  BorrowInput,
  BorrowRecord,
  DashboardStats,
  FieldErrors,
  Member,
  MemberInput,
  Paginated,
} from "./types";

// Configurable sa client/.env (VITE_API_URL)
const BASE_URL: string = (
  import.meta.env.VITE_API_URL ?? "http://localhost:5000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  fields: FieldErrors;

  constructor(message: string, status: number, fields: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

interface ErrorBody {
  error?: string;
  fields?: FieldErrors;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    throw new ApiError(
      "Cannot connect to the server. Please check that the server is running, then try again.",
      0
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const err = (body ?? {}) as ErrorBody;
    throw new ApiError(
      err.error ?? "Something went wrong. Please try again.",
      response.status,
      err.fields ?? {}
    );
  }
  return body as T;
}

type QueryValue = string | number | undefined;

function toQuery(params: Record<string, QueryValue>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

export type BookQuery = {
  search?: string;
  availability?: string;
  page?: number;
  limit?: number;
};
export type MemberQuery = {
  search?: string;
  borrowing?: string;
  page?: number;
  limit?: number;
};
export type BorrowQuery = {
  search?: string;
  status?: string;
  book_id?: number;
  member_id?: number;
  page?: number;
  limit?: number;
};

export const booksApi = {
  list: (query: BookQuery) =>
    request<Paginated<Book>>(`/books${toQuery(query)}`),
  get: (id: number) => request<Book>(`/books/${id}`),
  create: (input: BookInput) =>
    request<Book>("/books", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: BookInput) =>
    request<Book>(`/books/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  remove: (id: number) => request<void>(`/books/${id}`, { method: "DELETE" }),
};

export const membersApi = {
  list: (query: MemberQuery) =>
    request<Paginated<Member>>(`/members${toQuery(query)}`),
  get: (id: number) => request<Member>(`/members/${id}`),
  create: (input: MemberInput) =>
    request<Member>("/members", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: MemberInput) =>
    request<Member>(`/members/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  remove: (id: number) => request<void>(`/members/${id}`, { method: "DELETE" }),
};

export const borrowApi = {
  list: (query: BorrowQuery) =>
    request<Paginated<BorrowRecord>>(`/borrow${toQuery(query)}`),
  get: (id: number) => request<BorrowRecord>(`/borrow/${id}`),
  create: (input: BorrowInput) =>
    request<BorrowRecord>("/borrow", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  extend: (id: number, dueDate: string) =>
    request<BorrowRecord>(`/borrow/${id}`, {
      method: "PUT",
      body: JSON.stringify({ due_date: dueDate }),
    }),
  giveBack: (id: number) =>
    request<BorrowRecord>(`/borrow/${id}/return`, { method: "PUT" }),
  remove: (id: number) => request<void>(`/borrow/${id}`, { method: "DELETE" }),
};

export const dashboardApi = {
  get: () => request<DashboardStats>("/dashboard"),
};