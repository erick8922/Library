import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function Loading({ text = "Loading..." }: { text?: string }) {
  return (
    <div className="state-box" role="status">
      <div className="spinner" />
      <p className="muted">{text}</p>
    </div>
  );
}

interface ErrorBoxProps {
  message: string;
  onRetry?: () => void;
  backTo?: string;
  backLabel?: string;
}

export function ErrorBox({ message, onRetry, backTo, backLabel }: ErrorBoxProps) {
  return (
    <div className="state-box" role="alert">
      <h3>Oops, something went wrong</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      )}
      {backTo && (
        <Link to={backTo} className="btn btn-secondary">
          {backLabel ?? "Go back"}
        </Link>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  text?: string;
  children?: ReactNode;
}

export function EmptyState({ title, text, children }: EmptyStateProps) {
  return (
    <div className="state-box">
      <h3>{title}</h3>
      {text && <p className="muted">{text}</p>}
      {children}
    </div>
  );
}