USE library_db;

INSERT INTO books (title, author, total_copies) VALUES
  ('Noli Me Tangere', 'Jose Rizal', 3),
  ('El Filibusterismo', 'Jose Rizal', 2),
  ('Ibong Adarna', 'Anonymous', 2),
  ('Florante at Laura', 'Francisco Balagtas', 1),
  ('Introduction to Algorithms', 'Thomas H. Cormen', 2);

INSERT IGNORE INTO members (name, student_id, contact) VALUES
  ('Juan Dela Cruz', '2026-0001', '09171234567'),
  ('Maria Santos', '2026-0002', '09181234567'),
  ('Pedro Reyes', '2026-0003', '09191234567');

-- Overdue
INSERT INTO borrow_records (book_id, member_id, date_borrowed, due_date, date_returned)
SELECT b.id, m.id, DATE_SUB(CURDATE(), INTERVAL 14 DAY), DATE_SUB(CURDATE(), INTERVAL 7 DAY), NULL
FROM books b, members m
WHERE b.title = 'Noli Me Tangere' AND m.student_id = '2026-0001' LIMIT 1;

-- Returned
INSERT INTO borrow_records (book_id, member_id, date_borrowed, due_date, date_returned)
SELECT b.id, m.id, DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 3 DAY), DATE_SUB(CURDATE(), INTERVAL 5 DAY)
FROM books b, members m
WHERE b.title = 'Ibong Adarna' AND m.student_id = '2026-0002' LIMIT 1;

-- Currently borrowed
INSERT INTO borrow_records (book_id, member_id, date_borrowed, due_date, date_returned)
SELECT b.id, m.id, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 7 DAY), NULL
FROM books b, members m
WHERE b.title = 'Florante at Laura' AND m.student_id = '2026-0003' LIMIT 1;