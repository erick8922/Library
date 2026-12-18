interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  itemName: string;
  onChange: (page: number) => void;
}

export default function Pagination({
  page,
  totalPages,
  total,
  itemName,
  onChange,
}: PaginationProps) {
  return (
    <div className="pagination">
      <span className="muted">
        {total} {itemName}
      </span>
      {totalPages > 1 && (
        <div className="pagination-buttons">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={page <= 1}
            onClick={() => onChange(page - 1)}
          >
            ← Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={page >= totalPages}
            onClick={() => onChange(page + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}