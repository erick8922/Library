import type { Book } from "../types";

export default function AvailabilityBadge({ book }: { book: Book }) {
  if (book.available_copies > 0) {
    return (
      <span className="badge badge-green">
        {book.available_copies} of {book.total_copies} available
      </span>
    );
  }
  return <span className="badge badge-amber">All copies borrowed</span>;
}