import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, borrowApi, membersApi } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import Pagination from "../components/Pagination";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBox, Loading } from "../components/StateViews";
import { useToast } from "../components/Toast";
import { useAsync } from "../hooks/useAsync";
import { formatDate, plural } from "../utils";

function invalid(message: string): Promise<never> {
  return Promise.reject(new ApiError(message, 400));
}

export default function MemberDetails() {
  const { id } = useParams();
  const memberId = Number(id);
  const valid = Number.isInteger(memberId) && memberId > 0;
  const navigate = useNavigate();
  const toast = useToast();

  const [historyPage, setHistoryPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const member = useAsync(
    () =>
      valid
        ? membersApi.get(memberId)
        : invalid("This member link is not valid."),
    `member-${id}`
  );
  const history = useAsync(
    () =>
      valid
        ? borrowApi.list({ member_id: memberId, page: historyPage, limit: 5 })
        : invalid("This member link is not valid."),
    `member-history-${id}-${historyPage}`
  );

  async function handleDelete() {
    setDeleting(true);
    try {
      await membersApi.remove(memberId);
      toast.success("The member was deleted.");
      navigate("/members");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not delete the member."
      );
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (member.error) {
    return (
      <ErrorBox
        message={member.error}
        onRetry={member.reload}
        backTo="/members"
        backLabel="Back to members"
      />
    );
  }
  if (!member.data) return <Loading />;

  const m = member.data;

  return (
    <div>
      <p>
        <Link to="/members">← Back to members</Link>
      </p>

      <div className="page-header">
        <div>
          <h1>{m.name}</h1>
          <p className="muted">Student ID: {m.student_id}</p>
        </div>
        <div className="header-actions">
          <Link to={`/members/${m.id}/edit`} className="btn btn-secondary">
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

      <div className="card">
        <p>
          <strong>Mobile number:</strong> {m.contact}
        </p>
        <p style={{ margin: 0 }}>
          <strong>Books on loan:</strong>{" "}
          {m.active_borrows > 0
            ? `${m.active_borrows} ${plural(m.active_borrows, "book", "books")}`
            : "None"}
        </p>
      </div>

      <div className="card">
        <Link to={`/borrow/new?member_id=${m.id}`} className="btn">
          📖 Lend a book to this member
        </Link>
      </div>

      <h2>Borrowing history</h2>
      {history.error ? (
        <ErrorBox message={history.error} onRetry={history.reload} />
      ) : !history.data ? (
        <Loading />
      ) : history.data.data.length === 0 ? (
        <EmptyState
          title="This member has not borrowed any book yet"
          text="Their borrowing history will appear here."
        />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Borrowed</th>
                  <th>Due</th>
                  <th>Returned</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {history.data.data.map((record) => (
                  <tr key={record.id}>
                    <td className="cell-title" data-label="Book">
                      <Link to={`/books/${record.book_id}`}>{record.book_title}</Link>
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
        title="Delete this member?"
        confirmText="Yes, delete"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      >
        <p>
          Are you sure you want to delete <strong>{m.name}</strong>? This cannot be
          undone.
        </p>
        <p className="muted">A member who has borrow records cannot be deleted.</p>
      </ConfirmDialog>
    </div>
  );
}