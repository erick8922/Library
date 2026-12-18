import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import BookDetails from "./pages/BookDetails";
import BookForm from "./pages/BookForm";
import BookList from "./pages/BookList";
import Dashboard from "./pages/Dashboard";
import NotFound from "./pages/NotFound";
import Placeholder from "./pages/Placeholder";

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="books" element={<BookList />} />
            <Route path="books/new" element={<BookForm />} />
            <Route path="books/:id" element={<BookDetails />} />
            <Route path="books/:id/edit" element={<BookForm />} />
            <Route path="members/*" element={<Placeholder title="Members" />} />
            <Route path="borrow/*" element={<Placeholder title="Borrowed Books" />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}