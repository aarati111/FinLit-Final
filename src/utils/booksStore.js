import defaultBooks from "../data/defaultBooks";
import { KEYS, read, write } from "./storage";

// 
//same behaviour as initializeBooks()/getBooks() in your old books.html.
export function initializeBooks() {
  if (localStorage.getItem(KEYS.books) === null) write(KEYS.books, defaultBooks);
}
export function getBooks() {
  initializeBooks();
  return read(KEYS.books, []) || [];
}
export function saveBooks(books) {
  write(KEYS.books, books);
} export function getBookById(id) {
  return getBooks().find((b) => String(b.id) === String(id));
}
// BOOK001, BOOK002 ... one higher than the biggest number in use.
export function nextBookId(books = getBooks()) {
  const max = books.reduce((m, b) => {
    const n = parseInt(String(b.id).replace(/\D/g, ""), 10);
    return Number.isNaN(n) ? m : Math.max(m, n);
  }, 0);
  return "BOOK" + String(max + 1).padStart(3, "0");
}

export function addBook(data) {
  const books = getBooks();
  const book = { ...data, id: nextBookId(books) };
  saveBooks([...books, book]);
  return book;
}
//rt
export function updateBook(id, data) {
  saveBooks(getBooks().map((b) => (String(b.id) === String(id) ? { ...b, ...data, id: b.id } : b)));
}

export function deleteBook(id) {
  saveBooks(getBooks().filter((b) => String(b.id) !== String(id)));
}

export function getStockInfo(stock) {
  stock = Number(stock) || 0;
  if (stock <= 0) return { text: "Sold Out", className: "stock-out" };
  if (stock <= 5) return { text: stock + " left", className: "stock-low" };
  return { text: stock + " available", className: "stock-good" };
}
