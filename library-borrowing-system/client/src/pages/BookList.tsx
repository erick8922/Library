import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Book } from "../types";

export default function BookList() {
  const [books, setBooks] = useState<Book[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // maghihintay ng 300ms bago tumawag, para hindi bawat letra ay may request
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const data = await api<Book[]>(
          `/books?search=${encodeURIComponent(search)}`
        );
        setBooks(data);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div>
      <h2>Books</h2>
      <div className="toolbar">
        <input
          placeholder="Search by title or author"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Link to="/books/new" className="btn">Add Book</Link>
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? (
        <p>Loading...</p>
      ) : books.length === 0 ? (
        <p>No books found.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Author</th>
              <th>Total</th>
              <th>Available</th>
            </tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b.id}>
                <td><Link to={`/books/${b.id}`}>{b.title}</Link></td>
                <td>{b.author}</td>
                <td>{b.total_copies}</td>
                <td>{b.available_copies}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}