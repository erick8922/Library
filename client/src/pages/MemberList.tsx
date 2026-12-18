import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, membersApi } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import Pagination from "../components/Pagination";
import { EmptyState, ErrorBox, Loading } from "../components/StateViews";
import { useToast } from "../components/Toast";
import { useAsync } from "../hooks/useAsync";
import { useDebounce } from "../hooks/useDebounce";
import type { Member } from "../types";
import { plural } from "../utils";

const PAGE_SIZE = 10;

export default function MemberList() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const search = params.get("search") ?? "";
  const borrowing = params.get("borrowing") ?? "";
  const page = Number(params.get("page")) || 1;

  const [text, setText] = useState(search);
  const debouncedText = useDebounce(text, 300);
  const [toDelete, setToDelete] = useState<Member | null>(null);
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

  const members = useAsync(
    () =>
      membersApi.list({
        search,
        borrowing: borrowing || undefined,
        page,
        limit: PAGE_SIZE,
      }),
    `${search}|${borrowing}|${page}`
  );

  const filtersActive = search !== "" || borrowing !== "";

  function clearFilters() {
    setText("");
    setParams({}, { replace: true });
  }

  async function confirmDelete() {
    if (!toDelete || !members.data) return;
    setDeleting(true);
    try {
      await membersApi.remove(toDelete.id);
      toast.success(`${toDelete.name} was deleted.`);
      setToDelete(null);
      if (members.data.data.length === 1 && page > 1) {
        updateParams({ page: String(page - 1) });
      } else {
        members.reload();
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not delete the member."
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
          <h1>Members</h1>
          <p className="muted">The students who can borrow books.</p>
        </div>
        <div className="header-actions">
          <Link to="/members/new" className="btn">
            ➕ Add a member
          </Link>
        </div>
      </div>

      <div className="filters">
        <div className="field">
          <label htmlFor="member-search">Search</label>
          <input
            id="member-search"
            type="search"
            placeholder="Type a name, student ID, or mobile number"
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor="member-borrowing">Show</label>
          <select
            id="member-borrowing"
            value={borrowing}
            onChange={(event) =>
              updateParams({ borrowing: event.target.value, page: "" })
            }
          >
            <option value="">All members</option>
            <option value="yes">Have books to return</option>
            <option value="no">No books on loan</option>
          </select>
        </div>
        {filtersActive && (
          <button type="button" className="btn btn-secondary" onClick={clearFilters}>
            Clear search
          </button>
        )}
      </div>

      {members.error ? (
        <ErrorBox message={members.error} onRetry={members.reload} />
      ) : !members.data ? (
        <Loading text="Loading members..." />
      ) : members.data.data.length === 0 ? (
        filtersActive || page > 1 ? (
          <EmptyState
            title="No members match your search"
            text="Try a different word, or clear the search to see all members."
          >
            <button type="button" className="btn" onClick={clearFilters}>
              Show all members
            </button>
          </EmptyState>
        ) : (
          <EmptyState
            title="There are no members yet"
            text="Add the first member so they can borrow books."
          >
            <Link to="/members/new" className="btn">
              ➕ Add a member
            </Link>
          </EmptyState>
        )
      ) : (
        <>
          <p className="result-count">
            {members.data.total} {plural(members.data.total, "member", "members")}{" "}
            found
            {members.loading && " · Updating..."}
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Student ID</th>
                  <th>Mobile number</th>
                  <th>Books on loan</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.data.data.map((member) => (
                  <tr key={member.id}>
                    <td className="cell-title" data-label="Name">
                      <Link to={`/members/${member.id}`}>{member.name}</Link>
                    </td>
                    <td data-label="Student ID">{member.student_id}</td>
                    <td data-label="Mobile number">{member.contact}</td>
                    <td data-label="Books on loan">
                      {member.active_borrows > 0 ? (
                        <span className="badge badge-blue">
                          {member.active_borrows} on loan
                        </span>
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td className="cell-actions">
                      <div className="row-actions">
                        <Link
                          to={`/members/${member.id}`}
                          className="btn btn-secondary btn-small"
                        >
                          View
                        </Link>
                        <Link
                          to={`/members/${member.id}/edit`}
                          className="btn btn-secondary btn-small"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-small"
                          onClick={() => setToDelete(member)}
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
            page={members.data.page}
            totalPages={members.data.total_pages}
            total={members.data.total}
            itemName={plural(members.data.total, "member", "members")}
            onChange={(next) => updateParams({ page: next === 1 ? "" : String(next) })}
          />
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this member?"
        confirmText="Yes, delete"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        <p>
          Are you sure you want to delete <strong>{toDelete?.name}</strong>? This
          cannot be undone.
        </p>
        <p className="muted">
          A member who has borrow records cannot be deleted.
        </p>
      </ConfirmDialog>
    </div>
  );
}