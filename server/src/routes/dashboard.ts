import { Router } from "express";
import { pool } from "../db";
import { asyncHandler } from "../errors";
import type { DashboardStats, StatsRow } from "../types";

const router = Router();

// GET /api/dashboard
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query<StatsRow[]>(`
      SELECT
        (SELECT COUNT(*) FROM books) AS total_books,
        (SELECT CAST(COALESCE(SUM(total_copies), 0) AS UNSIGNED) FROM books) AS total_copies,
        (SELECT COUNT(*) FROM members) AS total_members,
        (SELECT COUNT(*) FROM borrow_records WHERE date_returned IS NULL) AS active_borrows,
        (SELECT COUNT(*) FROM borrow_records
           WHERE date_returned IS NULL AND due_date < CURDATE()) AS overdue_borrows
    `);
    const s = rows[0];
    const stats: DashboardStats = {
      total_books: Number(s.total_books),
      total_copies: Number(s.total_copies),
      available_copies: Number(s.total_copies) - Number(s.active_borrows),
      total_members: Number(s.total_members),
      active_borrows: Number(s.active_borrows),
      overdue_borrows: Number(s.overdue_borrows),
    };
    res.json(stats);
  })
);

export default router;