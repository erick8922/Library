import { Link } from "react-router-dom";
import { borrowApi, dashboardApi } from "../api";
import { EmptyState, ErrorBox, Loading } from "../components/StateViews";
import { useAsync } from "../hooks/useAsync";
import { formatDate } from "../utils";

export default function Dashboard() {
  const stats = useAsync(() => dashboardApi.get(), "dashboard-stats");
  const overdue = useAsync(
    () => borrowApi.list({ status: "overdue", limit: 5 }),
    "dashboard-overdue"
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Welcome</h1>
          <p className="muted">Here is what is happening in the library today.</p>
        </div>
      </div>

      <div className="quick-actions">
        <Link to="/borrow/new" className="btn">
          📖 Lend a book
        </Link>
        <Link to="/books/new" className="btn btn-secondary">
          ➕ Add a book
        </Link>
        <Link to="/members/new" className="btn btn-secondary">
          🧑 Add a member
        </Link>
      </div>

      {stats.error ? (
        <ErrorBox message={stats.error} onRetry={stats.reload} />
      ) : !stats.data ? (
        <Loading />
      ) : (
        <div className="stats">
          <Link to="/books" className="stat-card">
            <span className="stat-number">{stats.data.total_books}</span>
            <span className="stat-label">Book titles</span>
          </Link>
          <Link to="/books?availability=available" className="stat-card">
            <span className="stat-number">{stats.data.available_copies}</span>
            <span className="stat-label">
              Copies ready to borrow (of {stats.data.total_copies})
            </span>
          </Link>
          <Link to="/borrow?status=active" className="stat-card">
            <span className="stat-number">{stats.data.active_borrows}</span>
            <span className="stat-label">Books on loan</span>
          </Link>
          <Link
            to="/borrow?status=overdue"
            className={
              stats.data.overdue_borrows > 0 ? "stat-card stat-danger" : "stat-card"
            }
          >
            <span className="stat-number">{stats.data.overdue_borrows}</span>
            <span className="stat-label">Overdue books</span>
          </Link>
          <Link to="/members" className="stat-card">
            <span className="stat-number">{stats.data.total_members}</span>
            <span className="stat-label">Members</span>
          </Link>
        </div>
      )}

      <h2>Books that are overdue</h2>
      {overdue.error ? (
        <ErrorBox message={overdue.error} onRetry={overdue.reload} />
      ) : !overdue.data ? (
        <Loading />
      ) : overdue.data.data.length === 0 ? (
        <EmptyState
          title="Nothing is overdue 🎉"
          text="Every borrowed book is still within its due date."
        />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Borrowed by</th>
                  <th>Was due on</th>
                </tr>
              </thead>
              <tbody>
                {overdue.data.data.map((record) => (
                  <tr key={record.id}>
                    <td className="cell-title" data-label="Book">
                      <Link to={`/books/${record.book_id}`}>{record.book_title}</Link>
                    </td>
                    <td data-label="Borrowed by">{record.member_name}</td>
                    <td data-label="Was due on">{formatDate(record.due_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {overdue.data.total > overdue.data.data.length && (
            <p style={{ marginTop: 12 }}>
              <Link to="/borrow?status=overdue">
                See all {overdue.data.total} overdue books →
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  );
}