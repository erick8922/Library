import type { BorrowStatus } from "../types";

const STATUS: Record<BorrowStatus, { text: string; className: string }> = {
  borrowed: { text: "On loan", className: "badge badge-blue" },
  overdue: { text: "Overdue", className: "badge badge-red" },
  returned: { text: "Returned", className: "badge badge-green" },
};

export default function StatusBadge({ status }: { status: BorrowStatus }) {
  const info = STATUS[status];
  return <span className={info.className}>{info.text}</span>;
}