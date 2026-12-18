import { Router } from "express";
import type { ResultSetHeader } from "mysql2";
import { pool } from "../db";
import { asyncHandler, HttpError } from "../errors";
import type { BookCopiesRow, BorrowRow, CountRow, IdRow } from "../types";
import {
  addDays,
  likePattern,
  optionalId,
  paginated,
  parseId,
  parsePaging,
  queryString,
  today,
} from "../utils";
import { validateBorrow, validateDueDateUpdate } from "../validation";

const router = Router();

const FROM_JOINS = `
  FROM borrow_records r
  JOIN books b ON b.id = r.book_id
  JOIN members m ON m.id = r.member_id
`;

const SELECT_RECORDS = `
  SELECT r.id, r.book_id, b.title AS book_title, b.author AS book_author,
         r.member_id, m.name AS member_name, m.student_id,
         r.date_borrowed, r.due_date, r.date_returned,
         CASE
           WHEN r.date_returned IS NOT NULL THEN 'returned'
           WHEN r.due_date < CURDATE() THEN 'overdue'
           ELSE 'borrowed'
         END AS status
  ${FROM_JOINS}
`;

async function findRecord(id: number): Promise<BorrowRow> {
  const [rows] = await pool.query<BorrowRow[]>(
    `${SELECT_RECORDS} WHERE r.id = ?`,
    [id]
  );
  const record = rows[0];
  if (!record) {
    throw new HttpError(404, "Borrow record not found. It may have been deleted.");
  }
  return record;
}

// GET /api/borrow?status=active|overdue|returned&search=&book_id=&member_id=&page=&limit=
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const search = queryString(req.query.search);
    const status = queryString(req.query.status);
    const bookId = optionalId(req.query.book_id);
    const memberId = optionalId(req.query.member_id);
    const paging = parsePaging(req.query);

    const where: string[] = [];
    const params: (string | number)[] = [];

    if (status === "active") where.push("r.date_returned IS NULL");
    else if (status === "overdue")
      where.push("r.date_returned IS NULL AND r.due_date < CURDATE()");
    else if (status === "returned") where.push("r.date_returned IS NOT NULL");
    else if (status !== "") {
      throw new HttpError(400, "status must be 'active', 'overdue', or 'returned'.");
    }

    if (search) {
      const pattern = likePattern(search);
      where.push("(b.title LIKE ? OR m.name LIKE ? OR m.student_id LIKE ?)");
      params.push(pattern, pattern, pattern);
    }
    if (bookId !== null) {
      where.push("r.book_id = ?");
      params.push(bookId);
    }
    if (memberId !== null) {
      where.push("r.member_id = ?");
      params.push(memberId);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const [countRows] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total ${FROM_JOINS} ${whereSql}`,
      params
    );
    const [rows] = await pool.query<BorrowRow[]>(
      `${SELECT_RECORDS} ${whereSql}
       ORDER BY (r.date_returned IS NULL) DESC, r.date_borrowed DESC, r.id DESC
       LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset]
    );

    res.json(paginated(rows, Number(countRows[0].total), paging));
  })
);

// GET /api/borrow/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await findRecord(parseId(req.params.id)));
  })
);

// POST /api/borrow   body: { book_id, member_id, due_date? }
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = validateBorrow(req.body);
    const dueDate = input.due_date ?? addDays(7);

    const conn = await pool.getConnection();
    let newId = 0;
    try {
      await conn.beginTransaction();

      // FOR UPDATE: kung dalawang tao ang sabay na manghiram ng huling copy, isa lang ang makakakuha
      const [books] = await conn.query<BookCopiesRow[]>(
        "SELECT id, title, total_copies FROM books WHERE id = ? FOR UPDATE",
        [input.book_id]
      );
      const book = books[0];
      if (!book) {
        throw new HttpError(404, "The selected book no longer exists.", {
          book_id: "Please choose another book.",
        });
      }

      const [members] = await conn.query<IdRow[]>(
        "SELECT id FROM members WHERE id = ?",
        [input.member_id]
      );
      if (members.length === 0) {
        throw new HttpError(404, "The selected member no longer exists.", {
          member_id: "Please choose another member.",
        });
      }

      // Hindi pwedeng hiramin ulit ng parehong member ang parehong libro hangga't hindi pa naisasauli
      const [same] = await conn.query<IdRow[]>(
        "SELECT id FROM borrow_records WHERE book_id = ? AND member_id = ? AND date_returned IS NULL LIMIT 1",
        [input.book_id, input.member_id]
      );
      if (same.length > 0) {
        const message = "This member already borrowed this book and has not returned it yet.";
        throw new HttpError(409, message, { book_id: message });
      }

      // Rule: available = total_copies - mga record na wala pang date_returned
      const [borrowed] = await conn.query<CountRow[]>(
        "SELECT COUNT(*) AS total FROM borrow_records WHERE book_id = ? AND date_returned IS NULL",
        [input.book_id]
      );
      if (Number(borrowed[0].total) >= book.total_copies) {
        const message = `No copies of "${book.title}" are available right now. Please wait until one is returned.`;
        throw new HttpError(409, message, { book_id: message });
      }

      const [result] = await conn.query<ResultSetHeader>(
        "INSERT INTO borrow_records (book_id, member_id, date_borrowed, due_date) VALUES (?, ?, ?, ?)",
        [input.book_id, input.member_id, today(), dueDate]
      );
      newId = result.insertId;

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.status(201).json(await findRecord(newId));
  })
);

// PUT /api/borrow/:id   body: { due_date }   (palawigin ang due date)
router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const record = await findRecord(id);
    if (record.date_returned !== null) {
      throw new HttpError(
        409,
        "This book was already returned, so its due date can no longer be changed."
      );
    }
    const dueDate = validateDueDateUpdate(req.body);
    await pool.query("UPDATE borrow_records SET due_date = ? WHERE id = ?", [
      dueDate,
      id,
    ]);
    res.json(await findRecord(id));
  })
);

// PUT /api/borrow/:id/return
router.put(
  "/:id/return",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE borrow_records SET date_returned = ? WHERE id = ? AND date_returned IS NULL",
      [today(), id]
    );
    if (result.affectedRows === 0) {
      await findRecord(id); // 404 kung wala talaga
      throw new HttpError(409, "This book was already returned.");
    }
    res.json(await findRecord(id));
  })
);

// DELETE /api/borrow/:id
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await findRecord(id);
    await pool.query("DELETE FROM borrow_records WHERE id = ?", [id]);
    res.status(204).send();
  })
);

export default router;