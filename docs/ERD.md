# LibTrack — Entity Relationship Diagram (ERD)

Library Borrowing System · ITPE 130 Final Project

## Diagram

```mermaid
erDiagram
    BOOKS ||--o{ BORROW_RECORDS : "is borrowed in"
    MEMBERS ||--o{ BORROW_RECORDS : "makes"

    BOOKS {
        int id PK "auto increment"
        varchar title
        varchar author
        int total_copies "default 1"
    }

    MEMBERS {
        int id PK "auto increment"
        varchar name
        varchar student_id UK "unique"
        varchar contact
    }

    BORROW_RECORDS {
        int id PK "auto increment"
        int book_id FK
        int member_id FK
        date date_borrowed
        date due_date
        date date_returned "NULL until returned"
    }
```

## Relationships

| Relationship | Type | Meaning |
|---|---|---|
| `books` → `borrow_records` | One-to-many | One book can appear in many borrow records. Each record is for exactly one book (`book_id`). |
| `members` → `borrow_records` | One-to-many | One member can have many borrow records. Each record belongs to exactly one member (`member_id`). |

`borrow_records` is the table that connects books and members. It holds two foreign keys, so a member can borrow many books and a book can be borrowed by many members over time.

## Data dictionary

### `books`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT | PRIMARY KEY, AUTO_INCREMENT | Unique ID of the book |
| `title` | VARCHAR(255) | NOT NULL | Title of the book |
| `author` | VARCHAR(255) | NOT NULL | Author of the book |
| `total_copies` | INT | NOT NULL, DEFAULT 1 | Number of copies the library owns |

### `members`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT | PRIMARY KEY, AUTO_INCREMENT | Unique ID of the member |
| `name` | VARCHAR(255) | NOT NULL | Full name |
| `student_id` | VARCHAR(50) | NOT NULL, UNIQUE | Student ID number (no two members can share one) |
| `contact` | VARCHAR(50) | NOT NULL | Mobile number |

### `borrow_records`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INT | PRIMARY KEY, AUTO_INCREMENT | Unique ID of the record |
| `book_id` | INT | NOT NULL, FOREIGN KEY → `books(id)` | The book that was borrowed |
| `member_id` | INT | NOT NULL, FOREIGN KEY → `members(id)` | The member who borrowed it |
| `date_borrowed` | DATE | NOT NULL | Day the book was lent |
| `due_date` | DATE | NOT NULL | Day the book should be returned |
| `date_returned` | DATE | NULL | Day the book was returned. `NULL` means it has not been returned yet |

## Business rules

1. **No borrowing without an available copy.** A book can only be lent if it has at least one available copy.
2. **Available copies are computed, not stored.**

   ```
   available_copies = total_copies − (number of borrow records of that book where date_returned IS NULL)
   ```

3. **Status of a borrow record** is derived from its dates:
   - `returned` — `date_returned` is not NULL
   - `overdue` — `date_returned` is NULL and `due_date` is before today
   - `borrowed` — `date_returned` is NULL and `due_date` is today or later
4. **A member cannot borrow the same book again** while they still have an unreturned copy of it.
5. **A book or a member that has borrow records cannot be deleted.** The foreign keys block it, and the API answers with `409 Conflict`.
6. **Total copies cannot be set lower than the number of copies currently borrowed.**

## Database setup

- Table definitions: [`server/database/schema.sql`](../server/database/schema.sql)
- Sample data: [`server/database/seed.sql`](../server/database/seed.sql)

## Using the diagram in slides

GitHub draws the diagram above automatically. For the presentation, open the diagram code at [mermaid.live](https://mermaid.live), then download it as a PNG or SVG image.
