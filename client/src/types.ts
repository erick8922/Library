export type FieldErrors = Record<string, string>;

export interface Book {
  id: number;
  title: string;
  author: string;
  total_copies: number;
  available_copies: number;
}
export interface BookInput {
  title: string;
  author: string;
  total_copies: number;
}

export interface Member {
  id: number;
  name: string;
  student_id: string;
  contact: string;
  active_borrows: number;
}
export interface MemberInput {
  name: string;
  student_id: string;
  contact: string;
}

export type BorrowStatus = "borrowed" | "overdue" | "returned";

export interface BorrowRecord {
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
export interface BorrowInput {
  book_id: number;
  member_id: number;
  due_date: string | null;
}

export interface DashboardStats {
  total_books: number;
  total_copies: number;
  available_copies: number;
  total_members: number;
  active_borrows: number;
  overdue_borrows: number;
}

export interface Paginated<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}