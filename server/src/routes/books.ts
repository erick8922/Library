import { Router } from "express";
import type { ResultSetHeader } from "mysql2";
import { pool } from "../db";
import { asyncHandler, HttpError, mysqlErrorCode } from "../errors";
import type { BookInput, BookRow, CountRow, IdRow } from "../types";
import {
  likePattern,
  paginated,
  parseId,
  parsePaging,
  queryString,
} from "../utils";
import { validateBook } from "../validation";

const router = Router();

const SELECT_BOOKS = `
  SELECT b.id, b.title, b.author, b.total_copies,
         CAST(b.total_copies - COUNT(r.id) AS SIGNED) AS available_copies
  FROM books b
  LEFT JOIN borrow_records r
    ON r.book_id = b.id AND r.date_returned IS NULL
`;

async function findBook(id: number): Promise<BookRow> {
  const [rows] = await pool.query<BookRow[]>(
    `${SELECT_BOOKS} WHERE b.id = ? GROUP BY b.id`,
    [id]
  );
  const book = rows[0];
  if (!book) {
    throw new HttpError(404, "Book not found. It may have been deleted.");
  }
  return book;
}

async function assertNotDuplicate(input: BookInput, ignoreId: number): Promise<void> {
  const [rows] = await pool.query<IdRow[]>(
    "SELECT id FROM books WHERE title = ? AND author = ? AND id <> ? LIMIT 1",
    [input.title, input.author, ignoreId]
  );
  if (rows.length > 0) {
    throw new HttpError(
      409,
      "This book is already in the system. To add more copies, edit the book and increase its total copies.",
      { title: "This title by this author already exists." }
    );
  }
}

// GET /api/books?search=&availability=available|unavailable&page=1&limit=10
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const search = queryString(req.query.search);
    const availability = queryString(req.query.availability);
    const paging = parsePaging(req.query);

    const where: string[] = [];
    const params: (string | number)[] = [];

    if (search) {
      const pattern = likePattern(search);
      where.push("(b.title LIKE ? OR b.author LIKE ?)");
      params.push(pattern, pattern);
    }

    let having = "";
    if (availability === "available") having = "HAVING available_copies > 0";
    else if (availability === "unavailable") having = "HAVING available_copies <= 0";
    else if (availability !== "") {
      throw new HttpError(400, "availability must be 'available' or 'unavailable'.");
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const baseSql = `${SELECT_BOOKS} ${whereSql} GROUP BY b.id ${having}`;

    const [countRows] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total FROM (${baseSql}) AS filtered`,
      params
    );
    const [rows] = await pool.query<BookRow[]>(
      `${baseSql} ORDER BY b.title LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset]
    );

    res.json(paginated(rows, Number(countRows[0].total), paging));
  })
);

// GET /api/books/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await findBook(parseId(req.params.id)));
  })
);

// POST /api/books
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = validateBook(req.body);
    await assertNotDuplicate(input, 0);

    const [result] = await pool.query<ResultSetHeader>(
      "INSERT INTO books (title, author, total_copies) VALUES (?, ?, ?)",
      [input.title, input.author, input.total_copies]
    );
    res.status(201).json(await findBook(result.insertId));
  })
);

// PUT /api/books/:id
router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await findBook(id);
    const input = validateBook(req.body);

    const borrowedNow = current.total_copies - current.available_copies;
    if (input.total_copies < borrowedNow) {
      const message = `${borrowedNow} copy(ies) are currently borrowed, so total copies cannot be lower than ${borrowedNow}.`;
      throw new HttpError(409, message, { total_copies: message });
    }
    await assertNotDuplicate(input, id);

    await pool.query(
      "UPDATE books SET title = ?, author = ?, total_copies = ? WHERE id = ?",
      [input.title, input.author, input.total_copies, id]
    );
    res.json(await findBook(id));
  })
);

// DELETE /api/books/:id
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await findBook(id);

    try {
      await pool.query("DELETE FROM books WHERE id = ?", [id]);
    } catch (err) {
      if (mysqlErrorCode(err) === "ER_ROW_IS_REFERENCED_2") {
        throw new HttpError(
          409,
          "This book cannot be deleted because it has borrow records. Delete or keep its records first."
        );
      }
      throw err;
    }
    res.status(204).send();
  })
);

export default router;