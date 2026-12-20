# LibTrack — API Documentation

Library Borrowing System · ITPE 130 Final Project

- **Base URL (development):** `http://localhost:5000/api`
- **Format:** JSON requests and responses. Send `Content-Type: application/json` for `POST` and `PUT` requests.
- **Dates:** text in `YYYY-MM-DD` format, for example `2026-12-27`.
- **Authentication:** none (login is outside the project scope).

## Contents

1. [Conventions](#conventions)
2. [Endpoint summary](#endpoint-summary)
3. [Health and dashboard](#health-and-dashboard)
4. [Books](#books)
5. [Members](#members)
6. [Borrow records](#borrow-records)

---

## Conventions

### HTTP status codes

| Code | Meaning | Used when |
|---|---|---|
| `200` | OK | A request succeeded and returns data |
| `201` | Created | A new record was created (`POST`) |
| `204` | No Content | A record was deleted (`DELETE`); the response body is empty |
| `400` | Bad Request | Invalid input, invalid ID, or invalid query value |
| `404` | Not Found | The record or the endpoint does not exist |
| `409` | Conflict | The request is valid but breaks a rule (duplicate, no copies left, record already returned, record is in use) |
| `500` | Internal Server Error | Unexpected server or database problem |

### Error response

Every error uses the same shape. `fields` appears only when a specific input is the problem, so the form can show the message next to that input.

```json
{
  "error": "Some fields are not valid. Please check them and try again.",
  "fields": {
    "title": "Please enter the book title.",
    "total_copies": "Copies must be between 1 and 1000."
  }
}
```

An invalid ID in the URL (for example `/api/books/abc`):

```json
{ "error": "Invalid ID. It must be a positive whole number." }
```

An unknown endpoint (for example `/api/xyz`) returns `404`:

```json
{ "error": "The endpoint you requested does not exist." }
```

### Pagination

All list endpoints accept `page` and `limit` and return this shape:

| Query parameter | Default | Description |
|---|---|---|
| `page` | `1` | Page number |
| `limit` | `10` | Items per page (maximum `100`) |

```json
{
  "data": [],
  "page": 1,
  "limit": 10,
  "total": 25,
  "total_pages": 3
}
```

---

## Endpoint summary

| Method | Endpoint | Description | Success |
|---|---|---|---|
| GET | `/health` | Check the server and database | 200 |
| GET | `/dashboard` | Totals for the home page | 200 |
| GET | `/books` | List books (search, filter, pagination) | 200 |
| GET | `/books/:id` | Get one book | 200 |
| POST | `/books` | Add a book | 201 |
| PUT | `/books/:id` | Update a book | 200 |
| DELETE | `/books/:id` | Delete a book | 204 |
| GET | `/members` | List members (search, filter, pagination) | 200 |
| GET | `/members/:id` | Get one member | 200 |
| POST | `/members` | Add a member | 201 |
| PUT | `/members/:id` | Update a member | 200 |
| DELETE | `/members/:id` | Delete a member | 204 |
| GET | `/borrow` | List borrow records (search, filter, pagination) | 200 |
| GET | `/borrow/:id` | Get one borrow record | 200 |
| POST | `/borrow` | Lend a book to a member | 201 |
| PUT | `/borrow/:id` | Change the due date | 200 |
| PUT | `/borrow/:id/return` | Mark a book as returned | 200 |
| DELETE | `/borrow/:id` | Delete a borrow record | 204 |

---

## Health and dashboard

### GET `/health`

Checks that the server is running and can reach the database.

**Success — 200**

```json
{ "status": "ok", "database": "connected" }
```

**Errors**

| Status | When |
|---|---|
| 500 | The database cannot be reached ("Cannot reach the database. Please make sure MySQL is running.") |

### GET `/dashboard`

Returns the totals shown on the home page.

**Success — 200**

```json
{
  "total_books": 5,
  "total_copies": 10,
  "available_copies": 8,
  "total_members": 3,
  "active_borrows": 2,
  "overdue_borrows": 1
}
```

---

## Books

A book object (returned by every books endpoint):

```json
{
  "id": 1,
  "title": "Noli Me Tangere",
  "author": "Jose Rizal",
  "total_copies": 3,
  "available_copies": 2
}
```

`available_copies` is calculated by the server (`total_copies` minus the copies that have not been returned).

### Validation rules (POST and PUT)

| Field | Type | Rule |
|---|---|---|
| `title` | string | Required, 1 to 150 characters |
| `author` | string | Required, 1 to 100 characters |
| `total_copies` | number | Required, a whole number from 1 to 1000 |

Extra spaces are trimmed. A book with the same title and author as an existing book is rejected.

### GET `/books`

Lists books, sorted by title.

**Query parameters**

| Name | Required | Description |
|---|---|---|
| `search` | No | Matches part of the title or the author |
| `availability` | No | `available` (at least one copy free) or `unavailable` (all copies borrowed) |
| `page`, `limit` | No | See [Pagination](#pagination) |

**Example:** `GET /api/books?search=rizal&availability=available&page=1&limit=10`

**Success — 200**

```json
{
  "data": [
    {
      "id": 1,
      "title": "Noli Me Tangere",
      "author": "Jose Rizal",
      "total_copies": 3,
      "available_copies": 2
    },
    {
      "id": 2,
      "title": "El Filibusterismo",
      "author": "Jose Rizal",
      "total_copies": 2,
      "available_copies": 2
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 2,
  "total_pages": 1
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `availability` is not `available` or `unavailable` |

### GET `/books/:id`

**Success — 200** — a book object.

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | `:id` is not a positive whole number | Invalid ID. It must be a positive whole number. |
| 404 | No such book | Book not found. It may have been deleted. |

### POST `/books`

**Request body**

```json
{
  "title": "Ibong Adarna",
  "author": "Anonymous",
  "total_copies": 2
}
```

**Success — 201** — the new book object.

```json
{
  "id": 3,
  "title": "Ibong Adarna",
  "author": "Anonymous",
  "total_copies": 2,
  "available_copies": 2
}
```

**Errors**

| Status | When |
|---|---|
| 400 | A field breaks the validation rules. The response has `fields` per input |
| 409 | The same title and author already exist ("This book is already in the system...") |

**Example 400 response**

```json
{
  "error": "Some fields are not valid. Please check them and try again.",
  "fields": {
    "title": "Please enter the book title.",
    "author": "Please enter the author's name.",
    "total_copies": "Copies must be between 1 and 1000."
  }
}
```

### PUT `/books/:id`

Replaces the title, author, and total copies of a book.

**Request body** — same as `POST /books`.

**Success — 200** — the updated book object.

**Errors**

| Status | When |
|---|---|
| 400 | Invalid ID or invalid fields |
| 404 | No such book |
| 409 | `total_copies` is lower than the number of copies currently borrowed, or the title and author belong to another book |

**Example 409 response**

```json
{
  "error": "2 copy(ies) are currently borrowed, so total copies cannot be lower than 2.",
  "fields": {
    "total_copies": "2 copy(ies) are currently borrowed, so total copies cannot be lower than 2."
  }
}
```

### DELETE `/books/:id`

**Success — 204** — empty response body.

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | Invalid ID | Invalid ID. It must be a positive whole number. |
| 404 | No such book | Book not found. It may have been deleted. |
| 409 | The book has borrow records | This book cannot be deleted because it has borrow records. Delete or keep its records first. |

---

## Members

A member object (returned by every members endpoint):

```json
{
  "id": 1,
  "name": "Juan Dela Cruz",
  "student_id": "2026-0001",
  "contact": "09171234567",
  "active_borrows": 1
}
```

`active_borrows` is the number of books the member has not returned yet. It is calculated by the server.

### Validation rules (POST and PUT)

| Field | Type | Rule |
|---|---|---|
| `name` | string | Required, 2 to 100 characters, letters, spaces, and `. ' -` only |
| `student_id` | string | Required, 4 to 20 characters, letters, numbers, and `-` only. Saved in capital letters. Must be unique |
| `contact` | string | Required, 11 digits starting with `09` (spaces and dashes are removed before checking) |

### GET `/members`

Lists members, sorted by name.

**Query parameters**

| Name | Required | Description |
|---|---|---|
| `search` | No | Matches part of the name, student ID, or mobile number |
| `borrowing` | No | `yes` (has unreturned books) or `no` (no books on loan) |
| `page`, `limit` | No | See [Pagination](#pagination) |

**Example:** `GET /api/members?search=juan&borrowing=yes`

**Success — 200**

```json
{
  "data": [
    {
      "id": 1,
      "name": "Juan Dela Cruz",
      "student_id": "2026-0001",
      "contact": "09171234567",
      "active_borrows": 1
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "total_pages": 1
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `borrowing` is not `yes` or `no` |

### GET `/members/:id`

**Success — 200** — a member object.

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | Invalid ID | Invalid ID. It must be a positive whole number. |
| 404 | No such member | Member not found. They may have been deleted. |

### POST `/members`

**Request body**

```json
{
  "name": "Maria Santos",
  "student_id": "2026-0002",
  "contact": "09181234567"
}
```

**Success — 201** — the new member object.

```json
{
  "id": 2,
  "name": "Maria Santos",
  "student_id": "2026-0002",
  "contact": "09181234567",
  "active_borrows": 0
}
```

**Errors**

| Status | When |
|---|---|
| 400 | A field breaks the validation rules. The response has `fields` per input |
| 409 | The student ID is already registered |

**Example 400 response**

```json
{
  "error": "Some fields are not valid. Please check them and try again.",
  "fields": {
    "contact": "Mobile number must be 11 digits and start with 09, like 09171234567."
  }
}
```

**Example 409 response**

```json
{
  "error": "This student ID is already registered.",
  "fields": { "student_id": "This student ID is already registered." }
}
```

### PUT `/members/:id`

**Request body** — same as `POST /members`.

**Success — 200** — the updated member object.

**Errors**

| Status | When |
|---|---|
| 400 | Invalid ID or invalid fields |
| 404 | No such member |
| 409 | The student ID belongs to another member |

### DELETE `/members/:id`

**Success — 204** — empty response body.

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | Invalid ID | Invalid ID. It must be a positive whole number. |
| 404 | No such member | Member not found. They may have been deleted. |
| 409 | The member has borrow records | This member cannot be deleted because they have borrow records. |

---

## Borrow records

A borrow record object (returned by every borrow endpoint):

```json
{
  "id": 1,
  "book_id": 1,
  "book_title": "Noli Me Tangere",
  "book_author": "Jose Rizal",
  "member_id": 1,
  "member_name": "Juan Dela Cruz",
  "student_id": "2026-0001",
  "date_borrowed": "2026-12-20",
  "due_date": "2026-12-27",
  "date_returned": null,
  "status": "borrowed"
}
```

`status` is calculated by the server:

| Value | Meaning |
|---|---|
| `borrowed` | Not returned yet, and the due date is today or later |
| `overdue` | Not returned yet, and the due date has passed |
| `returned` | Already returned (`date_returned` has a date) |

### GET `/borrow`

Lists borrow records. Unreturned records come first, then the newest records.

**Query parameters**

| Name | Required | Description |
|---|---|---|
| `status` | No | `active` (not returned yet, includes overdue), `overdue`, or `returned` |
| `search` | No | Matches part of the book title, member name, or student ID |
| `book_id` | No | Only records of this book |
| `member_id` | No | Only records of this member |
| `page`, `limit` | No | See [Pagination](#pagination) |

**Example:** `GET /api/borrow?status=overdue&page=1&limit=5`

**Success — 200**

```json
{
  "data": [
    {
      "id": 1,
      "book_id": 1,
      "book_title": "Noli Me Tangere",
      "book_author": "Jose Rizal",
      "member_id": 1,
      "member_name": "Juan Dela Cruz",
      "student_id": "2026-0001",
      "date_borrowed": "2026-12-06",
      "due_date": "2026-12-13",
      "date_returned": null,
      "status": "overdue"
    }
  ],
  "page": 1,
  "limit": 5,
  "total": 1,
  "total_pages": 1
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `status` is not `active`, `overdue`, or `returned`, or `book_id` / `member_id` is not a positive whole number |

### GET `/borrow/:id`

**Success — 200** — a borrow record object.

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | Invalid ID | Invalid ID. It must be a positive whole number. |
| 404 | No such record | Borrow record not found. It may have been deleted. |

### POST `/borrow`

Lends a book to a member. The borrow date is today. If `due_date` is not sent, it is set to 7 days from today.

**Request body**

| Field | Type | Required | Rule |
|---|---|---|---|
| `book_id` | number | Yes | ID of an existing book |
| `member_id` | number | Yes | ID of an existing member |
| `due_date` | string | No | `YYYY-MM-DD`, from today up to 30 days from today |

```json
{
  "book_id": 1,
  "member_id": 1,
  "due_date": "2026-12-27"
}
```

**Success — 201** — the new borrow record object (status `borrowed`).

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | `book_id` or `member_id` is missing or not a number, or `due_date` is invalid, in the past, or more than 30 days away | Some fields are not valid. Please check them and try again. |
| 404 | The book or the member does not exist | The selected book no longer exists. / The selected member no longer exists. |
| 409 | The member already borrowed this book and has not returned it | This member already borrowed this book and has not returned it yet. |
| 409 | No copy of the book is available | No copies of "Noli Me Tangere" are available right now. Please wait until one is returned. |

**Example 409 response (no copies left)**

```json
{
  "error": "No copies of \"Noli Me Tangere\" are available right now. Please wait until one is returned.",
  "fields": {
    "book_id": "No copies of \"Noli Me Tangere\" are available right now. Please wait until one is returned."
  }
}
```

The check and the insert run inside one database transaction with a row lock on the book, so two people cannot take the last copy at the same time.

### PUT `/borrow/:id`

Changes the due date of a record that has not been returned yet.

**Request body**

```json
{ "due_date": "2027-01-05" }
```

The date must be from today up to 30 days from today.

**Success — 200** — the updated borrow record object.

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | Invalid ID or invalid date | Some fields are not valid. Please check them and try again. |
| 404 | No such record | Borrow record not found. It may have been deleted. |
| 409 | The book was already returned | This book was already returned, so its due date can no longer be changed. |

### PUT `/borrow/:id/return`

Marks the book as returned (the return date is today). No request body is needed.

**Success — 200** — the updated borrow record object.

```json
{
  "id": 1,
  "book_id": 1,
  "book_title": "Noli Me Tangere",
  "book_author": "Jose Rizal",
  "member_id": 1,
  "member_name": "Juan Dela Cruz",
  "student_id": "2026-0001",
  "date_borrowed": "2026-12-20",
  "due_date": "2026-12-27",
  "date_returned": "2026-12-24",
  "status": "returned"
}
```

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | Invalid ID | Invalid ID. It must be a positive whole number. |
| 404 | No such record | Borrow record not found. It may have been deleted. |
| 409 | Already returned | This book was already returned. |

### DELETE `/borrow/:id`

Deletes a borrow record. If the record was not returned yet, the copy counts as available again.

**Success — 204** — empty response body.

**Errors**

| Status | When | Message |
|---|---|---|
| 400 | Invalid ID | Invalid ID. It must be a positive whole number. |
| 404 | No such record | Borrow record not found. It may have been deleted. |
