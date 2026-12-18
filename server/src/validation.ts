import { HttpError } from "./errors";
import type { BookInput, BorrowInput, FieldErrors, MemberInput } from "./types";
import { addDays, isRealDate, today } from "./utils";

const GENERIC_MESSAGE =
  "Some fields are not valid. Please check them and try again.";

function fail(fields: FieldErrors): never {
  throw new HttpError(400, GENERIC_MESSAGE, fields);
}

function asRecord(body: unknown): Record<string, unknown> {
  return typeof body === "object" && body !== null
    ? (body as Record<string, unknown>)
    : {};
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function validateBook(body: unknown): BookInput {
  const data = asRecord(body);
  const errors: FieldErrors = {};

  const title = cleanText(data.title);
  const author = cleanText(data.author);
  const copies = data.total_copies;

  if (!title) errors.title = "Please enter the book title.";
  else if (title.length > 150)
    errors.title = "The title is too long (maximum 150 characters).";

  if (!author) errors.author = "Please enter the author's name.";
  else if (author.length > 100)
    errors.author = "The author's name is too long (maximum 100 characters).";

  if (typeof copies !== "number" || !Number.isInteger(copies)) {
    errors.total_copies = "Copies must be a whole number, like 1, 2, or 3.";
  } else if (copies < 1 || copies > 1000) {
    errors.total_copies = "Copies must be between 1 and 1000.";
  }

  if (Object.keys(errors).length > 0) fail(errors);
  return { title, author, total_copies: copies as number };
}

export function validateMember(body: unknown): MemberInput {
  const data = asRecord(body);
  const errors: FieldErrors = {};

  const name = cleanText(data.name);
  const studentId = cleanText(data.student_id).toUpperCase();
  const contact =
    typeof data.contact === "string" ? data.contact.replace(/[\s-]/g, "") : "";

  if (!name) errors.name = "Please enter the member's full name.";
  else if (name.length < 2) errors.name = "The name is too short.";
  else if (name.length > 100) errors.name = "The name is too long.";
  else if (!/^[\p{L}][\p{L}\s.'-]*$/u.test(name))
    errors.name = "The name can only contain letters, spaces, and . ' -";

  if (!studentId) errors.student_id = "Please enter the student ID.";
  else if (!/^[A-Z0-9-]{4,20}$/.test(studentId))
    errors.student_id =
      "Student ID can only have letters, numbers, and dashes (4 to 20 characters).";

  if (!contact) errors.contact = "Please enter a mobile number.";
  else if (!/^09\d{9}$/.test(contact))
    errors.contact =
      "Mobile number must be 11 digits and start with 09, like 09171234567.";

  if (Object.keys(errors).length > 0) fail(errors);
  return { name, student_id: studentId, contact };
}

export function validateDueDate(value: unknown): string {
  if (typeof value !== "string" || !isRealDate(value)) {
    fail({ due_date: "Please choose a valid date." });
  }
  if (value < today()) {
    fail({ due_date: "The due date cannot be in the past." });
  }
  if (value > addDays(30)) {
    fail({ due_date: "The due date cannot be more than 30 days from today." });
  }
  return value;
}

export function validateBorrow(body: unknown): BorrowInput {
  const data = asRecord(body);
  const errors: FieldErrors = {};

  const bookId = data.book_id;
  const memberId = data.member_id;

  if (typeof bookId !== "number" || !Number.isInteger(bookId) || bookId < 1)
    errors.book_id = "Please choose a book.";
  if (
    typeof memberId !== "number" ||
    !Number.isInteger(memberId) ||
    memberId < 1
  )
    errors.member_id = "Please choose a member.";

  let dueDate: string | null = null;
  if (data.due_date !== undefined && data.due_date !== null && data.due_date !== "") {
    try {
      dueDate = validateDueDate(data.due_date);
    } catch (err) {
      if (err instanceof HttpError && err.fields) Object.assign(errors, err.fields);
      else throw err;
    }
  }

  if (Object.keys(errors).length > 0) fail(errors);
  return { book_id: bookId as number, member_id: memberId as number, due_date: dueDate };
}

export function validateDueDateUpdate(body: unknown): string {
  return validateDueDate(asRecord(body).due_date);
}