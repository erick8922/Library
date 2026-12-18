import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="state-box">
      <h3>We couldn't find that page</h3>
      <p className="muted">The link may be wrong or the page may have moved.</p>
      <Link to="/" className="btn">
        Go to Home
      </Link>
    </div>
  );
}