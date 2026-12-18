import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, booksApi } from "../api";
import AvailabilityBadge from "../components/AvailabilityBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import Pagination from "../components/Pagination";
import { EmptyState, ErrorBox, Loading } from "../components/StateViews";
import { useToast } from "../components/Toast";
import { useAsync } from "../hooks/useAsync";
import { useDebounce } from "../hooks/useDebounce";
import type { Book } from "../types";
import { plural } from "../utils";

const PAGE_SIZE = 10;

export default function BookList() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  // Nasa URL ang filters, kaya hindi nawawala kapag nag-refresh o bumalik
  const search = params.get("search") ?? "";
  const availability = params.get("availability") ?? "";
  const page = Number(params.get("page")) || 1;

  const [text, setText] = useState(search);
  const debouncedText = useDebounce(text, 300);
  const [toDelete, setToDelete] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);

  function updateParams(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  }

  useEffect(() => {
    const trimmed = debouncedText.trim();
    if (trimmed !== search) updateParams({ search: trimmed, page: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedText]);

  const books = useAsync(
    () =>
      booksApi.list({
        search,
        availability: availability || undefined,
        page,
        limit: PAGE_SIZE,
      }),
    `${search}|${availability}|${page}`
  );

  const filtersActive = search !== "" || availability !== "";

  function clearFilters() {
    setText("");
    setParams({}, { replace: true });
  }

  async function confirmDelete() {
    if (!toDelete || !books.data) return;
    setDeleting(true);
    try {
      await booksApi.remove(toDelete.id);
      toast.success(`"${toDelete.title}" was deleted.`);
      setToDelete(null);
      if (books.data.data.length === 1 && page > 1) {
        updateParams({ page: String(page - 1) });
      } else {
        books.reload();
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not delete the book."
      );
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Books</h1>
          <p className="muted">Find a book, see who has it, or add a new one.</p>
        </div>
        <div className="header-actions">
          <Link to="/books/new" className="btn">
            ➕ Add a book
          </Link>
        </div>
      </div>

      <div className="filters">
        <div className="field">
          <label htmlFor="book-search">Search</label>
          <input
            id="book-search"
            type="search"
            placeholder="Type a title or an author"
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor="book-availability">Show</label>
          <select
            id="book-availability"
            value={availability}
            onChange={(event) =>
              updateParams({ availability: event.target.value, page: "" })
            }
          >
            <option value="">All books</option>
            <option value="available">Available to borrow</option>
            <option value="unavailable">All copies borrowed</option>
          </select>
        </div>
        {filtersActive && (
          <button type="button" className="btn btn-secondary" onClick={clearFilters}>
            Clear search
          </button>
        )}
      </div>

      {books.error ? (
        <ErrorBox message={books.error} onRetry={books.reload} />
      ) : !books.data ? (
        <Loading text="Loading books..." />
      ) : books.data.data.length === 0 ? (
        filtersActive || page > 1 ? (
          <EmptyState
            title="No books match your search"
            text="Try a different word, or clear the search to see all books."
          >
            <button type="button" className="btn" onClick={clearFilters}>
              Show all books
            </button>
          </EmptyState>
        ) : (
          <EmptyState
            title="There are no books yet"
            text="Add your first book to get started."
          >
            <Link to="/books/new" className="btn">
              ➕ Add a book
            </Link>
          </EmptyState>
        )
      ) : (
        <>
          <p className="result-count">
            {books.data.total} {plural(books.data.total, "book", "books")} found
            {books.loading && " · Updating..."}
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Author</th>
                  <th>Total copies</th>
                  <th>Availability</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {books.data.data.map((book) => (
                  <tr key={book.id}>
                    <td className="cell-title" data-label="Title">
                      <Link to={`/books/${book.id}`}>{book.title}</Link>
                    </td>
                    <td data-label="Author">{book.author}</td>
                    <td data-label="Total copies">{book.total_copies}</td>
                    <td data-label="Availability">
                      <AvailabilityBadge book={book} />
                    </td>
                    <td className="cell-actions">
                      <div className="row-actions">
                        <Link
                          to={`/books/${book.id}`}
                          className="btn btn-secondary btn-small"
                        >
                          View
                        </Link>
                        <Link
                          to={`/books/${book.id}/edit`}
                          className="btn btn-secondary btn-small"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-small"
                          onClick={() => setToDelete(book)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={books.data.page}
            totalPages={books.data.total_pages}
            total={books.data.total}
            itemName={plural(books.data.total, "book", "books")}
            onChange={(next) => updateParams({ page: next === 1 ? "" : String(next) })}
          />
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this book?"
        confirmText="Yes, delete it"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        <p>
          Are you sure you want to delete <strong>{toDelete?.title}</strong>? This
          cannot be undone.
        </p>
        <p className="muted">
          A book that has borrow records cannot be deleted.
        </p>
      </ConfirmDialog>
    </div>
  );
}