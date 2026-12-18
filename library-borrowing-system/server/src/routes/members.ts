import { Router } from "express";
import type { ResultSetHeader } from "mysql2";
import { pool } from "../db";
import { asyncHandler, HttpError, mysqlErrorCode } from "../errors";
import type { CountRow, MemberRow } from "../types";
import {
  likePattern,
  paginated,
  parseId,
  parsePaging,
  queryString,
} from "../utils";
import { validateMember } from "../validation";

const router = Router();

const SELECT_MEMBERS = `
  SELECT m.id, m.name, m.student_id, m.contact,
         CAST(COUNT(r.id) AS SIGNED) AS active_borrows
  FROM members m
  LEFT JOIN borrow_records r
    ON r.member_id = m.id AND r.date_returned IS NULL
`;

async function findMember(id: number): Promise<MemberRow> {
  const [rows] = await pool.query<MemberRow[]>(
    `${SELECT_MEMBERS} WHERE m.id = ? GROUP BY m.id`,
    [id]
  );
  const member = rows[0];
  if (!member) {
    throw new HttpError(404, "Member not found. They may have been deleted.");
  }
  return member;
}

function rethrowDuplicate(err: unknown): never {
  if (mysqlErrorCode(err) === "ER_DUP_ENTRY") {
    const message = "This student ID is already registered.";
    throw new HttpError(409, message, { student_id: message });
  }
  throw err;
}

// GET /api/members?search=&borrowing=yes|no&page=1&limit=10
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const search = queryString(req.query.search);
    const borrowing = queryString(req.query.borrowing);
    const paging = parsePaging(req.query);

    const where: string[] = [];
    const params: (string | number)[] = [];

    if (search) {
      const pattern = likePattern(search);
      where.push("(m.name LIKE ? OR m.student_id LIKE ? OR m.contact LIKE ?)");
      params.push(pattern, pattern, pattern);
    }

    let having = "";
    if (borrowing === "yes") having = "HAVING active_borrows > 0";
    else if (borrowing === "no") having = "HAVING active_borrows = 0";
    else if (borrowing !== "") {
      throw new HttpError(400, "borrowing must be 'yes' or 'no'.");
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const baseSql = `${SELECT_MEMBERS} ${whereSql} GROUP BY m.id ${having}`;

    const [countRows] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total FROM (${baseSql}) AS filtered`,
      params
    );
    const [rows] = await pool.query<MemberRow[]>(
      `${baseSql} ORDER BY m.name LIMIT ? OFFSET ?`,
      [...params, paging.limit, paging.offset]
    );

    res.json(paginated(rows, Number(countRows[0].total), paging));
  })
);

// GET /api/members/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await findMember(parseId(req.params.id)));
  })
);

// POST /api/members
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = validateMember(req.body);
    try {
      const [result] = await pool.query<ResultSetHeader>(
        "INSERT INTO members (name, student_id, contact) VALUES (?, ?, ?)",
        [input.name, input.student_id, input.contact]
      );
      res.status(201).json(await findMember(result.insertId));
    } catch (err) {
      rethrowDuplicate(err);
    }
  })
);

// PUT /api/members/:id
router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await findMember(id);
    const input = validateMember(req.body);
    try {
      await pool.query(
        "UPDATE members SET name = ?, student_id = ?, contact = ? WHERE id = ?",
        [input.name, input.student_id, input.contact, id]
      );
    } catch (err) {
      rethrowDuplicate(err);
    }
    res.json(await findMember(id));
  })
);

// DELETE /api/members/:id
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await findMember(id);
    try {
      await pool.query("DELETE FROM members WHERE id = ?", [id]);
    } catch (err) {
      if (mysqlErrorCode(err) === "ER_ROW_IS_REFERENCED_2") {
        throw new HttpError(
          409,
          "This member cannot be deleted because they have borrow records."
        );
      }
      throw err;
    }
    res.status(204).send();
  })
);

export default router;