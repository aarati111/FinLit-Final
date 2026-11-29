'use strict';
const { pool, withTransaction } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { notFound } = require('../utils/httpError');
const { toBook } = require('../utils/format');
const { likePattern } = require('../utils/sql');

const BOOK_COLUMNS =
  'id, name, author, genre, price, stock, pages, language, publication_year, description, image';

/** GET /api/books?search=&category=  (public) */
const list = asyncHandler(async (req, res) => {
  const { search, category } = req.query;
  const where = [];
  const params = [];
  if (search) {
    const like = likePattern(search);
    where.push('(name LIKE ? OR author LIKE ? OR genre LIKE ?)');
    params.push(like, like, like);
  }
  if (category && category !== 'All') {
    where.push('genre = ?');
    params.push(category);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await pool.query(`SELECT ${BOOK_COLUMNS} FROM books ${clause} ORDER BY id`, params);
  res.json({ books: rows.map(toBook) });
});

/** GET /api/books/categories  (public) */
const categories = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT DISTINCT genre FROM books WHERE genre <> "" ORDER BY genre');
  res.json({ categories: rows.map((r) => r.genre) });
});

/** GET /api/books/:id  (public) */
const getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`SELECT ${BOOK_COLUMNS} FROM books WHERE id = ?`, [req.params.id]);
  if (!rows.length) throw notFound('Book not found.');
  res.json({ book: toBook(rows[0]) });
});

/** BOOK001, BOOK002 ... one higher than the biggest number in use (same rule as the old frontend). */
async function nextBookId(conn) {
  const [rows] = await conn.query(
    "SELECT COALESCE(MAX(CAST(SUBSTRING(id, 5) AS UNSIGNED)), 0) AS max_n FROM books WHERE id REGEXP '^BOOK[0-9]+$' FOR UPDATE"
  );
  return `BOOK${String(Number(rows[0].max_n) + 1).padStart(3, '0')}`;
}

/** POST /api/books  (admin) */
const create = asyncHandler(async (req, res) => {
  const b = req.body;
  const id = await withTransaction(async (conn) => {
    const newId = await nextBookId(conn);
    await conn.query(
      `INSERT INTO books (id, name, author, genre, price, stock, pages, language, publication_year, description, image)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [newId, b.name, b.author, b.genre, b.price, b.stock, b.pages, b.language, b.publicationYear, b.description, b.image]
    );
    return newId;
  });
  const [rows] = await pool.query(`SELECT ${BOOK_COLUMNS} FROM books WHERE id = ?`, [id]);
  res.status(201).json({ message: 'Book added.', book: toBook(rows[0]) });
});

/** PUT /api/books/:id  (admin) - edit details, price and stock */
const update = asyncHandler(async (req, res) => {
  const b = req.body;
  const [result] = await pool.query(
    `UPDATE books
        SET name = ?, author = ?, genre = ?, price = ?, stock = ?, pages = ?, language = ?,
            publication_year = ?, description = ?, image = ?, updated_at = UTC_TIMESTAMP()
      WHERE id = ?`,
    [b.name, b.author, b.genre, b.price, b.stock, b.pages, b.language, b.publicationYear, b.description, b.image, req.params.id]
  );
  if (!result.affectedRows) throw notFound('Book not found.');
  const [rows] = await pool.query(`SELECT ${BOOK_COLUMNS} FROM books WHERE id = ?`, [req.params.id]);
  res.json({ message: 'Book updated.', book: toBook(rows[0]) });
});

/**
 * DELETE /api/books/:id  (admin)
 * Order history keeps its own copy of the book name/price, so deleting is safe.
 * Customers' carts lose the book automatically (ON DELETE CASCADE).
 */
const remove = asyncHandler(async (req, res) => {
  const [result] = await pool.query('DELETE FROM books WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) throw notFound('Book not found.');
  res.json({ message: 'Book deleted.' });
});

module.exports = { list, categories, getOne, create, update, remove };
