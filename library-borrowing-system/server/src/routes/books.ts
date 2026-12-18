import { Router } from "express";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "../db";

const router = Router();

// Validation: ginagamit sa create at update
function validateBook(body: any): string | null {
  const { title, author, total_copies } = body;
  if (!title || typeof title !== "string" || !title.trim()) {
    return "Title is required";
  }
  if (!author || typeof author !== "string" || !author.trim()) {
    return "Author is required";
  }
  if (!Number.isInteger(total_copies) || total_copies < 1) {
    return "Total copies must be a whole number of at least 1";
  }
  return null;
}

// Query na may available_copies (total minus mga hindi pa naisasauli)
const BOOKS_QUERY = `
  SELECT b.id, b.title, b.author, b.total_copies,
         b.total_copies - COUNT(r.id) AS available_copies
  FROM books b
  LEFT JOIN borrow_records r
    ON r.book_id = b.id AND r.date_returned IS NULL
`;

// GET /api/books?search=rizal
router.get("/", async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    let sql = BOOKS_QUERY;
    const params: string[] = [];
    if (search) {
      sql += " WHERE b.title LIKE ? OR b.author LIKE ?";
      params.push(`%${search}%`, `%${search}%`);
    }
    sql += " GROUP BY b.id ORDER BY b.title";
    const [rows] = await pool.query<RowDataPacket[]>(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch books" });
  }
});

// GET /api/books/:id
router.get("/:id", async (req, res) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      BOOKS_QUERY + " WHERE b.id = ? GROUP BY b.id",
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Book not found" });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch book" });
  }
});

// POST /api/books
router.post("/", async (req, res) => {
  const error = validateBook(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const { title, author, total_copies } = req.body;
    const [result] = await pool.query<ResultSetHeader>(
      "INSERT INTO books (title, author, total_copies) VALUES (?, ?, ?)",
      [title.trim(), author.trim(), total_copies]
    );
    res.status(201).json({ id: result.insertId, title, author, total_copies });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create book" });
  }
});

// PUT /api/books/:id
router.put("/:id", async (req, res) => {
  const error = validateBook(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const { title, author, total_copies } = req.body;
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE books SET title = ?, author = ?, total_copies = ? WHERE id = ?",
      [title.trim(), author.trim(), total_copies, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Book not found" });
    }
    res.json({ id: Number(req.params.id), title, author, total_copies });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update book" });
  }
});

// DELETE /api/books/:id
router.delete("/:id", async (req, res) => {
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "DELETE FROM books WHERE id = ?",
      [req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Book not found" });
    }
    res.json({ message: "Book deleted" });
  } catch (err: any) {
    if (err.code === "ER_ROW_IS_REFERENCED_2") {
      return res
        .status(409)
        .json({ error: "Cannot delete a book that has borrow records" });
    }
    console.error(err);
    res.status(500).json({ error: "Failed to delete book" });
  }
});

export default router;