import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, borrowApi } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import FormField from "../components/FormField";
import Pagination from "../components/Pagination";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBox, Loading } from "../components/StateViews";
import { useToast } from "../components/Toast";
import { useAsync } from "../hooks/useAsync";
import { useDebounce } from "../hooks/useDebounce";
import type { BorrowRecord } from "../types";
import { addDays, formatDate, plural, todayString } from "../utils";

const PAGE_SIZE = 10;

function daysLate(due: string): number {
  const [y, m, d] = due.split("-").map(Number);
  const dueDate = new Date(y, m - 1, d);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((now.getTime() - dueDate.getTime()) / 86400000));
}

export default function BorrowList() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const search = params.get("search") ?? "";
  const status = params.get("status") ?? "";
  const page = Number(params.get("page")) || 1;

  const [text, setText] = useState(search);
  const debouncedText = useDebounce(text, 300);

  const [toReturn, setToReturn] = useState<BorrowRecord | null>(null);
  const [toExtend, setToExtend] = useState<BorrowRecord | null>(null);
  const [toDelete, setToDelete] = useState<BorrowRecord | null>(null);
  const [newDue, setNewDue] = useState("");
  const [extendError, setExtendError] = useState("");
  const [busy, setBusy] = useState(false);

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

  const records = useAsync(
    () =>
      borrowApi.list({
        search,
        status: status || undefined,
        page,
        limit: PAGE_SIZE,
      }),
    `${search}|${status}|${page}`
  );

  const filtersActive = search !== "" || status !== "";

  function clearFilters() {
    setText("");
    setParams({}, { replace: true });
  }

  // Kapag nawala ang huling row ng page, bumalik sa naunang page
  function refreshList() {
    if (records.data && records.data.data.length === 1 && page > 1) {
      updateParams({ page: String(page - 1) });
    } else {
      records.reload();
    }
  }

  async function confirmReturn() {
    if (!toReturn) return;
    setBusy(true);
    try {
      await borrowApi.giveBack(toReturn.id);
      toast.success(`"${toReturn.book_title}" was returned by ${toReturn.member_name}.`);
      setToReturn(null);
      refreshList();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not return the book.");
      setToReturn(null);
      records.reload();
    } finally {
      setBusy(false);
    }
  }

  function openExtend(record: BorrowRecord) {
    setToExtend(record);
    setNewDue(record.due_date > todayString() ? record.due_date : addDays(7));
    setExtendError("");
  }

  async function confirmExtend() {
    if (!toExtend) return;
    if (!newDue) {
      setExtendError("Please choose a date.");
      return;
    }
    if (newDue < todayString()) {
      setExtendError("The due date cannot be in the past.");
      return;
    }
    if (newDue > addDays(30)) {
      setExtendError("The due date cannot be more than 30 days from today.");
      return;
    }
    setBusy(true);
    try {
      await borrowApi.extend(toExtend.id, newDue);
      toast.success(`The new due date is ${formatDate(newDue)}.`);
      setToExtend(null);
      records.reload();
    } catch (err) {
      setExtendError(
        err instanceof ApiError
          ? err.fields.due_date ?? err.message
          : "Could not change the due date."
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy(true);
    try {
      await borrowApi.remove(toDelete.id);
      toast.success("The record was deleted.");
      setToDelete(null);
      refreshList();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not delete the record.");
      setToDelete(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Borrowed Books</h1>
          <p className="muted">See who has which book, and mark books as returned.</p>
        </div>
        <div className="header-actions">
          <Link to="/borrow/new" className="btn">
            📖 Lend a book
          </Link>
        </div>
      </div>

      <div className="filters">
        <div className="field">
          <label htmlFor="borrow-search">Search</label>
          <input
            id="borrow-search"
            type="search"
            placeholder="Type a book title, member name, or student ID"
            value={text}
            onChange={(event) => setText(event.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor="borrow-status">Show</label>
          <select
            id="borrow-status"
            value={status}
            onChange={(event) => updateParams({ status: event.target.value, page: "" })}
          >
            <option value="">All records</option>
            <option value="active">Not returned yet</option>
            <option value="overdue">Overdue only</option>
            <option value="returned">Already returned</option>
          </select>
        </div>
        {filtersActive && (
          <button type="button" className="btn btn-secondary" onClick={clearFilters}>
            Clear search
          </button>
        )}
      </div>

      {records.error ? (
        <ErrorBox message={records.error} onRetry={records.reload} />
      ) : !records.data ? (
        <Loading text="Loading records..." />
      ) : records.data.data.length === 0 ? (
        filtersActive || page > 1 ? (
          <EmptyState
            title="No records match your search"
            text="Try a different word, or clear the search to see everything."
          >
            <button type="button" className="btn" onClick={clearFilters}>
              Show all records
            </button>
          </EmptyState>
        ) : (
          <EmptyState
            title="No books have been lent yet"
            text="When you lend a book, it will show up here."
          >
            <Link to="/borrow/new" className="btn">
              📖 Lend a book
            </Link>
          </EmptyState>
        )
      ) : (
        <>
          <p className="result-count">
            {records.data.total} {plural(records.data.total, "record", "records")} found
            {records.loading && " · Updating..."}
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Borrower</th>
                  <th>Borrowed</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.data.data.map((record) => (
                  <tr key={record.id}>
                    <td className="cell-title" data-label="Book">
                      <Link to={`/books/${record.book_id}`}>{record.book_title}</Link>
                    </td>
                    <td data-label="Borrower">
                      <div>
                        <Link to={`/members/${record.member_id}`}>
                          {record.member_name}
                        </Link>
                        <br />
                        <small className="muted">{record.student_id}</small>
                      </div>
                    </td>
                    <td data-label="Borrowed">{formatDate(record.date_borrowed)}</td>
                    <td data-label="Due">{formatDate(record.due_date)}</td>
                    <td data-label="Status">
                      <div>
                        <StatusBadge status={record.status} />
                        {record.status === "overdue" && (
                          <div>
                            <small className="muted">
                              {daysLate(record.due_date)}{" "}
                              {plural(daysLate(record.due_date), "day", "days")} late
                            </small>
                          </div>
                        )}
                        {record.status === "returned" && (
                          <div>
                            <small className="muted">
                              on {formatDate(record.date_returned)}
                            </small>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="cell-actions">
                      <div className="row-actions">
                        {record.status !== "returned" && (
                          <>
                            <button
                              type="button"
                              className="btn btn-small"
                              onClick={() => setToReturn(record)}
                            >
                              Mark as returned
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => openExtend(record)}
                            >
                              Change due date
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-small"
                          onClick={() => setToDelete(record)}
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
            page={records.data.page}
            totalPages={records.data.total_pages}
            total={records.data.total}
            itemName={plural(records.data.total, "record", "records")}
            onChange={(next) => updateParams({ page: next === 1 ? "" : String(next) })}
          />
        </>
      )}

      <ConfirmDialog
        open={toReturn !== null}
        title="Mark as returned?"
        confirmText="Yes, it was returned"
        busy={busy}
        onConfirm={confirmReturn}
        onCancel={() => setToReturn(null)}
      >
        <p>
          Mark <strong>{toReturn?.book_title}</strong> as returned by{" "}
          <strong>{toReturn?.member_name}</strong>?
        </p>
        <p className="muted">The copy will be available for others to borrow again.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={toExtend !== null}
        title="Change the due date"
        confirmText="Save new due date"
        busy={busy}
        onConfirm={confirmExtend}
        onCancel={() => setToExtend(null)}
      >
        <p>
          <strong>{toExtend?.book_title}</strong> · borrowed by{" "}
          {toExtend?.member_name}
        </p>
        <FormField
          label="New due date"
          htmlFor="extend-date"
          hint="You can choose a date up to 30 days from today."
          error={extendError}
        >
          <input
            id="extend-date"
            type="date"
            min={todayString()}
            max={addDays(30)}
            value={newDue}
            className={extendError ? "invalid" : ""}
            onChange={(event) => {
              setNewDue(event.target.value);
              setExtendError("");
            }}
          />
        </FormField>
      </ConfirmDialog>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this record?"
        confirmText="Yes, delete"
        danger
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        <p>
          Delete the record of <strong>{toDelete?.member_name}</strong> borrowing{" "}
          <strong>{toDelete?.book_title}</strong>? This cannot be undone.
        </p>
        {toDelete && toDelete.status !== "returned" && (
          <p className="muted">
            This book has not been returned yet. Deleting the record will count the
            copy as available again.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}