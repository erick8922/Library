import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pool } from "./db";
import booksRouter from "./routes/books";
import membersRouter from "./routes/members";
import borrowRouter from "./routes/borrow";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/books", booksRouter);

app.use("/api/members", membersRouter);
app.use("/api/borrow", borrowRouter);


app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/db-check", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT COUNT(*) AS books FROM books");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database connection failed" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});