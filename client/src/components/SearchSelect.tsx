import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { useDebounce } from "../hooks/useDebounce";
import "./SearchSelect.css";

interface SearchSelectProps<T> {
  id: string;
  value: T | null;
  onChange: (item: T | null) => void;
  search: (query: string) => Promise<T[]>;
  getKey: (item: T) => number;
  renderOption: (item: T) => ReactNode;
  renderSelected: (item: T) => ReactNode;
  placeholder: string;
  emptyText: string;
  invalid?: boolean;
  disabled?: boolean;
}

// Pumipili ang user mula sa listahan (may search) sa halip na mag-type ng ID
export default function SearchSelect<T>({
  id,
  value,
  onChange,
  search,
  getKey,
  renderOption,
  renderSelected,
  placeholder,
  emptyText,
  invalid = false,
  disabled = false,
}: SearchSelectProps<T>) {
  const [text, setText] = useState("");
  const debounced = useDebounce(text, 250);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const [focusInput, setFocusInput] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    search(debounced.trim())
      .then((result) => {
        if (cancelled) return;
        setItems(result);
        setActive(0);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load the list.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function choose(item: T) {
    onChange(item);
    setOpen(false);
    setText("");
    setFocusInput(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      else setActive((index) => Math.min(items.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(0, index - 1));
    } else if (event.key === "Enter") {
      if (open && items[active]) {
        event.preventDefault();
        choose(items[active]);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  if (value) {
    return (
      <div className={invalid ? "ss-picked invalid" : "ss-picked"}>
        <div>{renderSelected(value)}</div>
        {!disabled && (
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => {
              onChange(null);
              setText("");
              setFocusInput(true);
              setOpen(true);
            }}
          >
            Change
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="ss" ref={wrapRef}>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid ? true : undefined}
        className={invalid ? "invalid" : ""}
        placeholder={placeholder}
        value={text}
        autoComplete="off"
        disabled={disabled}
        autoFocus={focusInput}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />
      {open && (
        <ul className="ss-list" id={listId} role="listbox">
          {loading && items.length === 0 && <li className="ss-note">Searching...</li>}
          {error && <li className="ss-note error">{error}</li>}
          {!loading && !error && items.length === 0 && (
            <li className="ss-note">{emptyText}</li>
          )}
          {items.map((item, index) => (
            <li
              key={getKey(item)}
              role="option"
              aria-selected={index === active}
              className={index === active ? "ss-item active" : "ss-item"}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(item)}
            >
              {renderOption(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}