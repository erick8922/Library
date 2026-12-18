import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import BookList from "./pages/BookList";
import Placeholder from "./pages/Placeholder";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Placeholder title="Dashboard" />} />
          <Route path="/books" element={<BookList />} />
          <Route path="/books/new" element={<Placeholder title="Add Book" />} />
          <Route path="/books/:id" element={<Placeholder title="Book Details" />} />
          <Route path="/books/:id/edit" element={<Placeholder title="Edit Book" />} />
          <Route path="/members" element={<Placeholder title="Members" />} />
          <Route path="/borrow" element={<Placeholder title="Borrow Records" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}