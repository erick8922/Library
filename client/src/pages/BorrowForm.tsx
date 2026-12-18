import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError, booksApi, borrowApi, membersApi } from "../api";
import FormField from "../components/FormField";
import SearchSelect from "../components/SearchSelect";
import { useToast } from "../components/Toast";
import type { Book, FieldErrors, Member } from "../types";
import { addDays, formatDate, plural, todayString } from "../utils";

const QUICK_DUE = [
  { days: 3, label: "3 days" },
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 30, label: "1 month" },
];

function dueDateError(value: string): string | undefined {
  if (!value) return "Please choose a return date.";
  if (value < todayString()) return "The return date cannot be in the past.";
  if (value > addDays(30)) return "The return date cannot be more than 30 days from today.";
  return undefined;
}

async function searchBooks(query: string): Promise<Book[]> {
  const result = await booksApi.list({
    search: query,
    availability: "available",
    limit: 10,
  });
  return result.data;
}

async function searchMembers(query: string): Promise<Member[]> {
  const result = await membersApi.list({ search: query, limit: 10 });
  return result.data;
}

export default function BorrowForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();

  const presetBookId = Number(params.get("book_id")) || 0;
  const presetMemberId = Number(params.get("member_id")) || 0;

  const [book, setBook] = useState<Book | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [dueDate, setDueDate] = useState(addDays(7));
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [presetNote, setPresetNote] = useState("");
  const [saving, setSaving] = useState(false);

  // Kung galing sa page ng libro o ng member, naka-pili na agad
  useEffect(() => {
    let cancelled = false;
    if (presetBookId > 0) {
      booksApi
        .get(presetBookId)
        .then((found) => {
          if (cancelled) return;
          if (found.available_copies > 0) setBook(found);
          else
            setPresetNote(
              `"${found.title}" has no copy available right now, so please choose another book.`
            );
        })
        .catch(() => undefined);
    }
    if (presetMemberId > 0) {
      membersApi
        .get(presetMemberId)
        .then((found) => {
          if (!cancelled) setMember(found);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clearError(field: string) {
    if (!serverErrors[field]) return;
    const next = { ...serverErrors };
    delete next[field];
    setServerErrors(next);
  }

  const dueError = serverErrors.due_date ?? dueDateError(dueDate);
  const canSubmit = book !== null && member !== null && !dueDateError(dueDate) && !saving;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!book || !member || dueDateError(dueDate)) return;

    setFormError("");
    setSaving(true);
    try {
      const saved = await borrowApi.create({
        book_id: book.id,
        member_id: member.id,
        due_date: dueDate,
      });
      toast.success(
        `${saved.member_name} borrowed "${saved.book_title}". Due on ${formatDate(saved.due_date)}.`
      );
      navigate("/borrow?status=active");
    } catch (err) {
      if (err instanceof ApiError) {
        setServerErrors(err.fields);
        setFormError(err.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <p>
        <Link to="/borrow">← Back to borrowed books</Link>
      </p>
      <h1>Lend a book</h1>
      <p className="muted">
        Choose the book, choose who is borrowing it, then confirm the return date.
      </p>

      <form className="card form-card" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="banner banner-error" role="alert">
            {formError}
          </div>
        )}
        {presetNote && <div className="banner banner-info">{presetNote}</div>}

        <FormField
          label="1. Which book?"
          htmlFor="book"
          required
          hint="Only books that have a copy available are shown. Type a title or author to search."
          error={serverErrors.book_id}
        >
          <SearchSelect
            id="book"
            value={book}
            onChange={(item) => {
              setBook(item);
              clearError("book_id");
            }}
            search={searchBooks}
            getKey={(item) => item.id}
            placeholder="Click here, or type a title or author"
            emptyText="No available book found. Try another word."
            invalid={Boolean(serverErrors.book_id)}
            renderOption={(item) => (
              <>
                <span className="ss-title">{item.title}</span>
                <span className="ss-sub">
                  by {item.author} · {item.available_copies} of {item.total_copies}{" "}
                  available
                </span>
              </>
            )}
            renderSelected={(item) => (
              <>
                <span className="ss-title">{item.title}</span>
                <span className="ss-sub">
                  by {item.author} · {item.available_copies} of {item.total_copies}{" "}
                  available
                </span>
              </>
            )}
          />
        </FormField>

        <FormField
          label="2. Who is borrowing it?"
          htmlFor="member"
          required
          hint="Type a name, student ID, or mobile number to search."
          error={serverErrors.member_id}
        >
          <SearchSelect
            id="member"
            value={member}
            onChange={(item) => {
              setMember(item);
              clearError("member_id");
              clearError("book_id");
            }}
            search={searchMembers}
            getKey={(item) => item.id}
            placeholder="Click here, or type a name or student ID"
            emptyText="No member found. Try another word, or add the member first."
            invalid={Boolean(serverErrors.member_id)}
            renderOption={(item) => (
              <>
                <span className="ss-title">{item.name}</span>
                <span className="ss-sub">
                  {item.student_id} · {item.active_borrows}{" "}
                  {plural(item.active_borrows, "book", "books")} on loan
                </span>
              </>
            )}
            renderSelected={(item) => (
              <>
                <span className="ss-title">{item.name}</span>
                <span className="ss-sub">
                  {item.student_id} · {item.active_borrows}{" "}
                  {plural(item.active_borrows, "book", "books")} on loan
                </span>
              </>
            )}
          />
        </FormField>

        <FormField
          label="3. When should it be returned?"
          htmlFor="due"
          required
          hint="You can choose a date up to 30 days from today."
          error={dueError}
        >
          <div className="form-actions" style={{ marginTop: 0, marginBottom: 10 }}>
            {QUICK_DUE.map((option) => (
              <button
                key={option.days}
                type="button"
                className={
                  dueDate === addDays(option.days)
                    ? "btn btn-small"
                    : "btn btn-secondary btn-small"
                }
                aria-pressed={dueDate === addDays(option.days)}
                onClick={() => {
                  setDueDate(addDays(option.days));
                  clearError("due_date");
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <input
            id="due"
            type="date"
            min={todayString()}
            max={addDays(30)}
            value={dueDate}
            className={dueError ? "invalid" : ""}
            aria-invalid={dueError ? true : undefined}
            onChange={(event) => {
              setDueDate(event.target.value);
              clearError("due_date");
            }}
          />
        </FormField>

        {book && member && !dueDateError(dueDate) && (
          <div className="banner banner-info">
            <strong>{member.name}</strong> will borrow <strong>{book.title}</strong>{" "}
            and should return it by <strong>{formatDate(dueDate)}</strong>.
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="btn" disabled={!canSubmit}>
            {saving ? "Saving..." : "Lend book"}
          </button>
          <Link to="/borrow" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
        {(!book || !member) && (
          <p className="hint">Choose a book and a member to continue.</p>
        )}
      </form>
    </div>
  );
}