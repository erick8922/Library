import { Router } from "express";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "../db";

const router = Router();

const LIST_QUERY = `
  SELECT r.id, r.book_id, b.title AS book_title,
         r.member_id, m.name AS member_name, m.student_id,
         r.date_borrowed, r.due_date, r.date_returned,
         (r.date_returned IS NULL AND r.due_date < CURDATE()) AS is_overdue
  FROM borrow_records r
  JOIN books b ON b.id = r.book_id
  JOIN members m ON m.id = r.member_id
`;

// GET /api/borrow?status=active | returned | overdue
router.get("/", async (req, res) => {
  try {
    let where = "";
    switch (req.query.status) {
      case "active":
        where = " WHERE r.date_returned IS NULL";
        break;
      case "returned":
        where = " WHERE r.date_returned IS NOT NULL";
        break;
      case "overdue":
        where = " WHERE r.date_returned IS NULL AND r.due_date < CURDATE()";
        break;
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      LIST_QUERY + where + " ORDER BY r.date_borrowed DESC, r.id DESC"
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch borrow records" });
  }
});

// GET /api/borrow/:id
router.get("/:id", async (req, res) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      LIST_QUERY + " WHERE r.id = ?",
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Borrow record not found" });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch borrow record" });
  }
});

// POST /api/borrow   body: { book_id, member_id, due_date? }
router.post("/", async (req, res) => {
  const { book_id, member_id, due_date } = req.body;

  if (!Number.isInteger(book_id) || !Number.isInteger(member_id)) {
    return res
      .status(400)
      .json({ error: "book_id and member_id are required (numbers)" });
  }

  if (due_date !== undefined) {
    const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
    if (
      typeof due_date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(due_date) ||
      isNaN(new Date(due_date).getTime())
    ) {
      return res.status(400).json({ error: "due_date must be YYYY-MM-DD" });
    }
    if (due_date < today) {
      return res.status(400).json({ error: "due_date cannot be in the past" });
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // FOR UPDATE: iniiwasan nito na dalawang tao ang sabay na makakuha ng huling copy
    const [books] = await conn.query<RowDataPacket[]>(
      "SELECT id, total_copies FROM books WHERE id = ? FOR UPDATE",
      [book_id]
    );
    if (books.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: "Book not found" });
    }

    const [members] = await conn.query<RowDataPacket[]>(
      "SELECT id FROM members WHERE id = ?",
      [member_id]
    );
    if (members.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: "Member not found" });
    }

    // Rule: available = total_copies - mga record na walang date_returned
    const [counts] = await conn.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS borrowed FROM borrow_records WHERE book_id = ? AND date_returned IS NULL",
      [book_id]
    );
    if (counts[0].borrowed >= books[0].total_copies) {
      await conn.rollback();
      return res.status(409).json({ error: "No available copies of this book" });
    }

    const [result] = await conn.query<ResultSetHeader>(
      `INSERT INTO borrow_records (book_id, member_id, date_borrowed, due_date)
       VALUES (?, ?, CURDATE(), COALESCE(?, DATE_ADD(CURDATE(), INTERVAL 7 DAY)))`,
      [book_id, member_id, due_date ?? null]
    );

    await conn.commit();
    res.status(201).json({ id: result.insertId, book_id, member_id });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: "Failed to borrow book" });
  } finally {
    conn.release();
  }
});

// PUT /api/borrow/:id/return
router.put("/:id/return", async (req, res) => {
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE borrow_records SET date_returned = CURDATE() WHERE id = ? AND date_returned IS NULL",
      [req.params.id]
    );
    if (result.affectedRows === 0) {
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT id FROM borrow_records WHERE id = ?",
        [req.params.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: "Borrow record not found" });
      }
      return res.status(409).json({ error: "Book was already returned" });
    }
    res.json({ message: "Book returned" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to return book" });
  }
});

// DELETE /api/borrow/:id
router.delete("/:id", async (req, res) => {
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "DELETE FROM borrow_records WHERE id = ?",
      [req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Borrow record not found" });
    }
    res.json({ message: "Borrow record deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete borrow record" });
  }
});

export default router;