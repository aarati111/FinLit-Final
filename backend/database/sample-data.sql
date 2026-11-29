-- =====================================================================
-- FinLit sample data: the 8 starter books from the original frontend.
-- Safe to run more than once (existing ids are left untouched).
-- The administrator account is created by `npm run db:admin`
-- (using ADMIN_EMAIL / ADMIN_PASSWORD from backend/.env) so that no
-- password is ever stored in a file.
-- =====================================================================

USE finlit_db;

INSERT IGNORE INTO books
  (id, name, author, genre, price, stock, pages, language, publication_year, description, image)
VALUES
  ('BOOK001', 'Personal Finance for Beginners', 'John Smith',     'Personal Finance', 500, 10, 180, 'English', 2026,
   'A simple guide to managing money, budgeting and building healthy financial habits.', ''),
  ('BOOK002', 'Introduction to Investment',     'Michael Brown',  'Investment',       650,  8, 220, 'English', 2026,
   'An introductory guide to investment concepts and financial decision-making.', ''),
  ('BOOK003', 'The Art of Saving Money',        'Sarah Wilson',   'Saving',           450, 12, 160, 'English', 2026,
   'Learn practical methods for saving money and developing better financial habits.', ''),
  ('BOOK004', 'Understanding Insurance',        'David Wilson',   'Insurance',        700,  6, 200, 'English', 2026,
   'A beginner-friendly introduction to insurance and financial protection.', ''),
  ('BOOK005', 'Banking Basics',                 'Robert Taylor',  'Banking',          550,  9, 190, 'English', 2026,
   'Understand basic banking services, accounts and everyday financial transactions.', ''),
  ('BOOK006', 'Smart Investing for Beginners',  'James Anderson', 'Investment',       800,  5, 250, 'English', 2026,
   'A practical introduction to investing and long-term financial growth.', ''),
  ('BOOK007', 'Money Management Guide',         'Emily Johnson',  'Personal Finance', 600,  7, 210, 'English', 2026,
   'Learn how to organize income, expenses, savings and financial goals.', ''),
  ('BOOK008', 'Saving for Financial Freedom',   'William Clark',  'Saving',           500, 10, 175, 'English', 2026,
   'Strategies for disciplined saving and building a stronger financial future.', '');
