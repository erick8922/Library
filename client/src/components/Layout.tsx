import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import "./Layout.css";

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const LINKS: NavItem[] = [
  { to: "/", label: "Home", end: true },
  { to: "/books", label: "Books" },
  { to: "/members", label: "Members" },
  { to: "/borrow", label: "Borrowed Books" },
];

export default function Layout() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand" onClick={() => setOpen(false)}>
            <img src="/logo.png" alt="" className="brand-logo" />
            <span className="brand-name">LibTrack</span>
          </Link>
          <button
            type="button"
            className="menu-button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Close" : "Menu"}
          </button>
          <nav className={open ? "nav open" : "nav"}>
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}