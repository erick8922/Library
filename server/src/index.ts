import express from "express";
import cors from "cors";
import { config } from "./config";
import { pool } from "./db";
import { asyncHandler } from "./errors";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import booksRouter from "./routes/books";
import membersRouter from "./routes/members";
import borrowRouter from "./routes/borrow";
import dashboardRouter from "./routes/dashboard";

const app = express();

app.use(cors());
app.use(express.json());

app.get(
  "/api/health",
  asyncHandler(async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  })
);

app.use("/api/dashboard", dashboardRouter);
app.use("/api/books", booksRouter);
app.use("/api/members", membersRouter);
app.use("/api/borrow", borrowRouter);

// Dapat laging pinakahuli ang dalawang ito
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`Server running on http://localhost:${config.port}`);
});