import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, booksApi, borrowApi } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import Pagination from "../components/Pagination";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBox, Loading } from "../components/StateViews";
import { useToast } from "../components/Toast";
import { useAsync } from "../hooks/useAsync";
import { formatDate, plural } from "../utils";

function invalid<T>(message: string): Promise<T> {
  return Promise.reject(new ApiError(message, 400));
}

export default function BookDetails() {
  const { id } = useParams();
  const bookId = Number(id);
  const valid = Number.isInteger(bookId) && bookId > 0;
  const navigate = useNavigate();
  const toast = useToast();

  const [historyPage, setHistoryPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const book = useAsync(
    () => (valid ? booksApi.get(bookId) : invalid("This book link is not valid.")),
    `book-${id}`
  );
  const history = useAsync(
    () =>
      valid
        ? borrowApi.list({ book_id: bookId, page: historyPage, limit: 5 })
        : invalid("This book link is not valid."),
    `book-history-${id}-${historyPage}`
  );

  async function handleDelete() {
    setDeleting(true);
    try {
      await booksApi.remove(bookId);
      toast.success("The book was deleted.");
      navigate("/books");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete the book.");
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (book.error) {
    return (
      <ErrorBox
        message={book.error}
        onRetry={book.reload}
        backTo="/books"
        backLabel="Back to books"
      />
    );
  }
  if (!book.data) return <Loading />;

  const b = book.data;
  const onLoan = b.total_copies - b.available_copies;

  return (
    <div>
      <p>
        <Link to="/books">← Back to books</Link>
      </p>

      <div className="page-header">
        <div>
          <h1>{b.title}</h1>
          <p className="muted">by {b.author}</p>
        </div>
        <div className="header-actions">
          <Link to={`/books/${b.id}/edit`} className="btn btn-secondary">
            Edit
          </Link>
          <button
            type="button"
            className="btn btn-outline-danger"
            onClick={() => setConfirmOpen(true)}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="stats">
        <div className="stat-card">
          <span className="stat-number">{b.total_copies}</span>
          <span className="stat-label">Total copies</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{b.available_copies}</span>
          <span className="stat-label">Available now</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{onLoan}</span>
          <span className="stat-label">On loan</span>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        {b.available_copies > 0 ? (
          <Link to={`/borrow/new?book_id=${b.id}`} className="btn">
            📖 Lend this book
          </Link>
        ) : (
          <p style={{ margin: 0 }}>
            All copies of this book are on loan right now. You can lend it again
            after a copy is returned.
          </p>
        )}
      </div>

      <h2>Borrowing history</h2>
      {history.error ? (
        <ErrorBox message={history.error} onRetry={history.reload} />
      ) : !history.data ? (
        <Loading />
      ) : history.data.data.length === 0 ? (
        <EmptyState
          title="Nobody has borrowed this book yet"
          text="Its borrowing history will appear here."
        />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Borrower</th>
                  <th>Borrowed</th>
                  <th>Due</th>
                  <th>Returned</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {history.data.data.map((record) => (
                  <tr key={record.id}>
                    <td className="cell-title" data-label="Borrower">
                      <Link to={`/members/${record.member_id}`}>
                        {record.member_name}
                      </Link>
                    </td>
                    <td data-label="Borrowed">{formatDate(record.date_borrowed)}</td>
                    <td data-label="Due">{formatDate(record.due_date)}</td>
                    <td data-label="Returned">{formatDate(record.date_returned)}</td>
                    <td data-label="Status">
                      <StatusBadge status={record.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={history.data.page}
            totalPages={history.data.total_pages}
            total={history.data.total}
            itemName={plural(history.data.total, "record", "records")}
            onChange={setHistoryPage}
          />
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Delete this book?"
        confirmText="Yes, delete it"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      >
        <p>
          Are you sure you want to delete <strong>{b.title}</strong>? This cannot be
          undone.
        </p>
        <p className="muted">A book that has borrow records cannot be deleted.</p>
      </ConfirmDialog>
    </div>
  );
}