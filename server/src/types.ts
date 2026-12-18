import type { RowDataPacket } from "mysql2";

// ---------- Books ----------
export interface BookInput {
  title: string;
  author: string;
  total_copies: number;
}
export interface Book extends BookInput {
  id: number;
}
export interface BookWithAvailability extends Book {
  available_copies: number;
}

// ---------- Members ----------
export interface MemberInput {
  name: string;
  student_id: string;
  contact: string;
}
export interface Member extends MemberInput {
  id: number;
}
export interface MemberWithActivity extends Member {
  active_borrows: number;
}

// ---------- Borrow records ----------
export type BorrowStatus = "borrowed" | "overdue" | "returned";

export interface BorrowInput {
  book_id: number;
  member_id: number;
  due_date: string | null;
}
export interface BorrowRecordDetails {
  id: number;
  book_id: number;
  book_title: string;
  book_author: string;
  member_id: number;
  member_name: string;
  student_id: string;
  date_borrowed: string;
  due_date: string;
  date_returned: string | null;
  status: BorrowStatus;
}

// ---------- Dashboard ----------
export interface DashboardStats {
  total_books: number;
  total_copies: number;
  available_copies: number;
  total_members: number;
  active_borrows: number;
  overdue_borrows: number;
}

// ---------- Responses ----------
export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}
export type FieldErrors = Record<string, string>;
export interface ErrorResponse {
  error: string;
  fields?: FieldErrors;
}

// ---------- Database row types ----------
export interface BookRow extends RowDataPacket, BookWithAvailability {}
export interface MemberRow extends RowDataPacket, MemberWithActivity {}
export interface BorrowRow extends RowDataPacket, BorrowRecordDetails {}
export interface IdRow extends RowDataPacket {
  id: number;
}
export interface CountRow extends RowDataPacket {
  total: number;
}
export interface BookCopiesRow extends RowDataPacket {
  id: number;
  title: string;
  total_copies: number;
}
export interface StatsRow extends RowDataPacket {
  total_books: number;
  total_copies: number;
  total_members: number;
  active_borrows: number;
  overdue_borrows: number;
}