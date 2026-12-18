import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import BookDetails from "./pages/BookDetails";
import BookForm from "./pages/BookForm";
import BookList from "./pages/BookList";
import BorrowForm from "./pages/BorrowForm";
import BorrowList from "./pages/BorrowList";
import Dashboard from "./pages/Dashboard";
import MemberDetails from "./pages/MemberDetails";
import MemberForm from "./pages/MemberForm";
import MemberList from "./pages/MemberList";
import NotFound from "./pages/NotFound";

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
            <Route path="members" element={<MemberList />} />
            <Route path="members/new" element={<MemberForm />} />
            <Route path="members/:id" element={<MemberDetails />} />
            <Route path="members/:id/edit" element={<MemberForm />} />
            <Route path="borrow" element={<BorrowList />} />
            <Route path="borrow/new" element={<BorrowForm />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}