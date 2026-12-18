import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, booksApi } from "../api";
import FormField from "../components/FormField";
import { ErrorBox, Loading } from "../components/StateViews";
import { useToast } from "../components/Toast";
import { useAsync } from "../hooks/useAsync";
import type { Book, BookInput, FieldErrors } from "../types";

interface Values {
  title: string;
  author: string;
  copies: string;
}

// Parehong rule ng server, para makita agad ng user ang mali
function validate(values: Values, minCopies: number): FieldErrors {
  const errors: FieldErrors = {};
  const title = values.title.trim();
  const author = values.author.trim();
  const copiesText = values.copies.trim();
  const copies = Number(copiesText);

  if (!title) errors.title = "Please type the book title.";
  else if (title.length > 150) errors.title = "The title is too long (maximum 150 letters).";

  if (!author) errors.author = "Please type the author's name.";
  else if (author.length > 100) errors.author = "The name is too long (maximum 100 letters).";

  if (copiesText === "") {
    errors.total_copies = "Please enter how many copies the library has.";
  } else if (!Number.isInteger(copies)) {
    errors.total_copies = "Copies must be a whole number, like 1, 2, or 3.";
  } else if (copies < 1 || copies > 1000) {
    errors.total_copies = "Copies must be between 1 and 1000.";
  } else if (copies < minCopies) {
    errors.total_copies = `${minCopies} ${
      minCopies === 1 ? "copy is" : "copies are"
    } currently borrowed, so the total cannot be lower than ${minCopies}.`;
  }
  return errors;
}

function BookFormFields({ book }: { book: Book | null }) {
  const navigate = useNavigate();
  const toast = useToast();

  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author ?? "");
  const [copies, setCopies] = useState(book ? String(book.total_copies) : "1");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const borrowedNow = book ? book.total_copies - book.available_copies : 0;
  const minCopies = Math.max(1, borrowedNow);
  const clientErrors = validate({ title, author, copies }, borrowedNow);

  function touch(field: string) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function clearServerError(field: string) {
    if (!serverErrors[field]) return;
    const next = { ...serverErrors };
    delete next[field];
    setServerErrors(next);
  }

  function errorFor(field: string): string | undefined {
    if (serverErrors[field]) return serverErrors[field];
    return touched[field] || submitted ? clientErrors[field] : undefined;
  }

  function changeCopies(delta: number) {
    const current = Number(copies) || 0;
    const next = Math.min(1000, Math.max(minCopies, current + delta));
    setCopies(String(next));
    touch("total_copies");
    clearServerError("total_copies");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setFormError("");

    if (Object.keys(clientErrors).length > 0) {
      setFormError("Please fix the fields marked in red, then try again.");
      return;
    }

    const input: BookInput = {
      title: title.trim().replace(/\s+/g, " "),
      author: author.trim().replace(/\s+/g, " "),
      total_copies: Number(copies),
    };

    setSaving(true);
    try {
      const saved = book
        ? await booksApi.update(book.id, input)
        : await booksApi.create(input);
      toast.success(book ? "Your changes were saved." : `"${saved.title}" was added.`);
      navigate(`/books/${saved.id}`);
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
        <Link to={book ? `/books/${book.id}` : "/books"}>← Back</Link>
      </p>
      <h1>{book ? "Edit book" : "Add a new book"}</h1>
      <p className="muted">Fields marked with * are required.</p>

      <form className="card form-card" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="banner banner-error" role="alert">
            {formError}
          </div>
        )}

        <FormField
          label="Book title"
          htmlFor="title"
          required
          hint="Example: Noli Me Tangere"
          error={errorFor("title")}
        >
          <input
            id="title"
            type="text"
            value={title}
            maxLength={150}
            autoComplete="off"
            autoFocus={!book}
            className={errorFor("title") ? "invalid" : ""}
            aria-invalid={errorFor("title") ? true : undefined}
            onChange={(event) => {
              setTitle(event.target.value);
              clearServerError("title");
            }}
            onBlur={() => touch("title")}
          />
        </FormField>

        <FormField
          label="Author"
          htmlFor="author"
          required
          hint="Example: Jose Rizal"
          error={errorFor("author")}
        >
          <input
            id="author"
            type="text"
            value={author}
            maxLength={100}
            autoComplete="off"
            className={errorFor("author") ? "invalid" : ""}
            aria-invalid={errorFor("author") ? true : undefined}
            onChange={(event) => {
              setAuthor(event.target.value);
              clearServerError("author");
            }}
            onBlur={() => touch("author")}
          />
        </FormField>

        <FormField
          label="Number of copies"
          htmlFor="copies"
          required
          hint={
            borrowedNow > 0
              ? `${borrowedNow} ${
                  borrowedNow === 1 ? "copy is" : "copies are"
                } on loan, so you cannot go lower than ${borrowedNow}.`
              : "How many copies of this book does the library have?"
          }
          error={errorFor("total_copies")}
        >
          <div className="stepper">
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="One less copy"
              onClick={() => changeCopies(-1)}
              disabled={(Number(copies) || 0) <= minCopies}
            >
              −
            </button>
            <input
              id="copies"
              type="number"
              inputMode="numeric"
              min={minCopies}
              max={1000}
              step={1}
              value={copies}
              className={errorFor("total_copies") ? "invalid" : ""}
              aria-invalid={errorFor("total_copies") ? true : undefined}
              onKeyDown={(event) => {
                if (["e", "E", "+", "-", "."].includes(event.key)) event.preventDefault();
              }}
              onChange={(event) => {
                setCopies(event.target.value.replace(/\D/g, ""));
                clearServerError("total_copies");
              }}
              onBlur={() => touch("total_copies")}
            />
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="One more copy"
              onClick={() => changeCopies(1)}
              disabled={(Number(copies) || 0) >= 1000}
            >
              +
            </button>
          </div>
        </FormField>

        <div className="form-actions">
          <button type="submit" className="btn" disabled={saving}>
            {saving ? "Saving..." : book ? "Save changes" : "Add book"}
          </button>
          <Link to={book ? `/books/${book.id}` : "/books"} className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function BookForm() {
  const { id } = useParams();
  const isEdit = id !== undefined;
  const bookId = Number(id);

  const existing = useAsync<Book | null>(
    () => (isEdit ? booksApi.get(bookId) : Promise.resolve(null)),
    `book-form-${id ?? "new"}`
  );

  if (!isEdit) return <BookFormFields book={null} />;

  if (existing.error) {
    return (
      <ErrorBox
        message={existing.error}
        onRetry={existing.reload}
        backTo="/books"
        backLabel="Back to books"
      />
    );
  }
  if (!existing.data) return <Loading />;

  return <BookFormFields key={existing.data.id} book={existing.data} />;
}