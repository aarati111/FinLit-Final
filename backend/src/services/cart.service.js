'use strict';
const config = require('../config/env');
const { pool, withTransaction } = require('../config/db');
const { round2 } = require('../utils/format');
const { notFound, conflict } = require('../utils/httpError');

const { maxQtyPerBook, deliveryCharge, freeDeliveryThreshold } = config.store;

/** Delivery rule from the original Cart page: charged below the threshold, free above. */
function deliveryFor(subtotal) {
  return subtotal > 0 && subtotal < freeDeliveryThreshold ? deliveryCharge : 0;
}

function summarize(items) {
  const subtotal = round2(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  const delivery = deliveryFor(subtotal);
  return {
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal,
    deliveryCharge: delivery,
    total: round2(subtotal + delivery),
  };
}

const allowedQuantity = (stock) => Math.max(0, Math.min(Number(stock), maxQtyPerBook));

async function loadItems(conn, userId) {
  const [rows] = await conn.query(
    `SELECT ci.book_id, ci.quantity, b.name, b.author, b.genre, b.price, b.stock, b.image
       FROM cart_items ci
       JOIN books b ON b.id = ci.book_id
      WHERE ci.user_id = ?
      ORDER BY ci.created_at, ci.book_id`,
    [userId]
  );
  return rows.map((r) => ({
    id: r.book_id, // the React cart uses `id` for the book id
    name: r.name,
    author: r.author || '',
    genre: r.genre || '',
    price: Number(r.price),
    quantity: Number(r.quantity),
    image: r.image || '',
    stock: Number(r.stock),
  }));
}

/**
 * The customer's cart. Items that were sold out are removed and quantities above the
 * available stock are lowered, so the cart never shows something that cannot be bought.
 * `adjusted: true` tells the page to show its "cart was updated" warning.
 */
async function getCart(userId) {
  const items = await loadItems(pool, userId);
  let adjusted = false;
  const valid = [];

  for (const item of items) {
    const allowed = allowedQuantity(item.stock);
    if (allowed <= 0) {
      await pool.query('DELETE FROM cart_items WHERE user_id = ? AND book_id = ?', [userId, item.id]);
      adjusted = true;
    } else if (item.quantity > allowed) {
      await pool.query('UPDATE cart_items SET quantity = ? WHERE user_id = ? AND book_id = ?', [allowed, userId, item.id]);
      valid.push({ ...item, quantity: allowed });
      adjusted = true;
    } else {
      valid.push(item);
    }
  }
  return { items: valid, ...summarize(valid), adjusted, freeDeliveryThreshold };
}

async function fetchBook(conn, bookId) {
  const [rows] = await conn.query('SELECT id, name, price, stock FROM books WHERE id = ?', [bookId]);
  if (!rows.length) throw notFound('This book could not be found.');
  return rows[0];
}

/** Same messages the original React context produced. */
function addError(book, existingQty, addQty) {
  const stock = Number(book.stock);
  if (stock <= 0) return 'This book is sold out.';
  const wanted = existingQty + addQty;
  if (wanted > stock) {
    if (existingQty > 0) {
      return addQty === 1
        ? 'You cannot add more than the available stock.'
        : `Only ${stock} copy/copies of this book are available.`;
    }
    return `Only ${stock} copy/copies are available.`;
  }
  if (wanted > maxQtyPerBook) return `You can order at most ${maxQtyPerBook} copies of a book.`;
  return null;
}

async function addItem(userId, bookId, quantity) {
  const book = await fetchBook(pool, bookId);
  const [existing] = await pool.query('SELECT quantity FROM cart_items WHERE user_id = ? AND book_id = ?', [userId, bookId]);
  const existingQty = existing.length ? Number(existing[0].quantity) : 0;

  const error = addError(book, existingQty, quantity);
  if (error) throw conflict(error);

  if (existing.length) {
    await pool.query('UPDATE cart_items SET quantity = ? WHERE user_id = ? AND book_id = ?', [existingQty + quantity, userId, bookId]);
  } else {
    await pool.query('INSERT INTO cart_items (user_id, book_id, quantity) VALUES (?, ?, ?)', [userId, bookId, quantity]);
  }
  return getCart(userId);
}

/** Set an exact quantity. Too-large values are lowered to what is available and reported in `notice`. */
async function setQuantity(userId, bookId, quantity) {
  const book = await fetchBook(pool, bookId);
  const [existing] = await pool.query('SELECT 1 FROM cart_items WHERE user_id = ? AND book_id = ?', [userId, bookId]);
  if (!existing.length) throw notFound('That book is not in your cart.');

  const allowed = allowedQuantity(book.stock);
  let notice = null;
  let finalQty = quantity;
  if (allowed <= 0) {
    await pool.query('DELETE FROM cart_items WHERE user_id = ? AND book_id = ?', [userId, bookId]);
    return { cart: await getCart(userId), notice: `"${book.name}" is sold out and was removed from your cart.` };
  }
  if (quantity > allowed) {
    finalQty = allowed;
    notice =
      allowed < maxQtyPerBook || Number(book.stock) <= maxQtyPerBook
        ? `Only ${Number(book.stock)} copy/copies are currently available.`
        : `You can order at most ${maxQtyPerBook} copies of a book.`;
  }
  await pool.query('UPDATE cart_items SET quantity = ? WHERE user_id = ? AND book_id = ?', [finalQty, userId, bookId]);
  return { cart: await getCart(userId), notice };
}

async function removeItem(userId, bookId) {
  await pool.query('DELETE FROM cart_items WHERE user_id = ? AND book_id = ?', [userId, bookId]);
  return getCart(userId);
}

async function clearCart(userId) {
  await pool.query('DELETE FROM cart_items WHERE user_id = ?', [userId]);
  return getCart(userId);
}

/** "Buy Now": the cart becomes just this book (same behaviour as the original frontend). */
async function buyNow(userId, bookId, quantity) {
  await withTransaction(async (conn) => {
    const book = await fetchBook(conn, bookId);
    const error = addError(book, 0, quantity);
    if (error) throw conflict(error);
    await conn.query('DELETE FROM cart_items WHERE user_id = ?', [userId]);
    await conn.query('INSERT INTO cart_items (user_id, book_id, quantity) VALUES (?, ?, ?)', [userId, bookId, quantity]);
  });
  return getCart(userId);
}

/** Per-item stock problems for the current cart (does not modify anything). */
async function findIssues(conn, userId) {
  const items = await loadItems(conn, userId);
  const issues = [];
  for (const item of items) {
    if (item.stock <= 0) issues.push({ bookId: item.id, name: item.name, message: `"${item.name}" is sold out.` });
    else if (item.quantity > item.stock)
      issues.push({ bookId: item.id, name: item.name, message: `Only ${item.stock} copy/copies of "${item.name}" are available.` });
    else if (item.quantity > maxQtyPerBook)
      issues.push({ bookId: item.id, name: item.name, message: `You can order at most ${maxQtyPerBook} copies of "${item.name}".` });
  }
  return { items, issues };
}

/** Called before checkout: reports whether every item can still be bought. */
async function validateCart(userId) {
  const { items, issues } = await findIssues(pool, userId);
  if (!items.length) throw conflict('Your cart is empty.', { issues: [] });
  if (issues.length) throw conflict('Some books in your cart are no longer available in the requested quantity.', { issues });
  return { valid: true, cart: { items, ...summarize(items), adjusted: false, freeDeliveryThreshold } };
}

module.exports = {
  deliveryFor,
  summarize,
  getCart,
  addItem,
  setQuantity,
  removeItem,
  clearCart,
  buyNow,
  validateCart,
};
