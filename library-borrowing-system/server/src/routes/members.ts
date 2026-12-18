import { Router } from "express";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "../db";

const router = Router();

function validateMember(body: any): string | null {
  const { name, student_id, contact } = body;
  if (!name || typeof name !== "string" || !name.trim()) {
    return "Name is required";
  }
  if (!student_id || typeof student_id !== "string" || !student_id.trim()) {
    return "Student ID is required";
  }
  if (!contact || typeof contact !== "string" || !contact.trim()) {
    return "Contact is required";
  }
  // Contact: numbers lang, 7 hanggang 15 digits (pwedeng may + sa unahan)
  if (!/^\+?\d{7,15}$/.test(contact.trim())) {
    return "Contact must be 7 to 15 digits";
  }
  return null;
}

// GET /api/members?search=juan
router.get("/", async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    let sql = "SELECT id, name, student_id, contact FROM members";
    const params: string[] = [];
    if (search) {
      sql += " WHERE name LIKE ? OR student_id LIKE ?";
      params.push(`%${search}%`, `%${search}%`);
    }
    sql += " ORDER BY name";
    const [rows] = await pool.query<RowDataPacket[]>(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch members" });
  }
});

// GET /api/members/:id
router.get("/:id", async (req, res) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT id, name, student_id, contact FROM members WHERE id = ?",
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Member not found" });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch member" });
  }
});

// POST /api/members
router.post("/", async (req, res) => {
  const error = validateMember(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const { name, student_id, contact } = req.body;
    const [result] = await pool.query<ResultSetHeader>(
      "INSERT INTO members (name, student_id, contact) VALUES (?, ?, ?)",
      [name.trim(), student_id.trim(), contact.trim()]
    );
    res.status(201).json({ id: result.insertId, name, student_id, contact });
  } catch (err: any) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Student ID already exists" });
    }
    console.error(err);
    res.status(500).json({ error: "Failed to create member" });
  }
});

// PUT /api/members/:id
router.put("/:id", async (req, res) => {
  const error = validateMember(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const { name, student_id, contact } = req.body;
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE members SET name = ?, student_id = ?, contact = ? WHERE id = ?",
      [name.trim(), student_id.trim(), contact.trim(), req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Member not found" });
    }
    res.json({ id: Number(req.params.id), name, student_id, contact });
  } catch (err: any) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Student ID already exists" });
    }
    console.error(err);
    res.status(500).json({ error: "Failed to update member" });
  }
});

// DELETE /api/members/:id
router.delete("/:id", async (req, res) => {
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "DELETE FROM members WHERE id = ?",
      [req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Member not found" });
    }
    res.json({ message: "Member deleted" });
  } catch (err: any) {
    if (err.code === "ER_ROW_IS_REFERENCED_2") {
      return res
        .status(409)
        .json({ error: "Cannot delete a member that has borrow records" });
    }
    console.error(err);
    res.status(500).json({ error: "Failed to delete member" });
  }
});

export default router;