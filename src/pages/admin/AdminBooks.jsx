
import { useEffect, useMemo, useState } from "react";
import {
  getBooks,
  addBook,
  updateBook,
  deleteBook,
  getStockInfo,
} from "../../utils/booksStore";

const emptyForm = {
  name: "",
  author: "",
  genre: "",
  price: "",
  stock: "",
  image: "",
  description: "",
  pages: "",
  language: "English",
  publicationYear: "",
};

export default function AdminBooks() {
  const [books, setBooks] = useState(() => getBooks());
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [message, setMessage] = useState("");

  function refreshBooks() {
    setBooks(getBooks());
  }

  useEffect(() => {
    const handleStorage = () => refreshBooks();
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const totalStock = books.reduce(
    (sum, book) => sum + (Number(book.stock) || 0),
    0
  );

  const outOfStock = books.filter(
    (book) => Number(book.stock) <= 0
  ).length;

  const lowStock = books.filter(
    (book) => Number(book.stock) > 0 && Number(book.stock) <= 5
  ).length;

  const inStock = books.filter(
    (book) => Number(book.stock) > 5
  ).length;

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();

    return books.filter((book) => {
      const matchesSearch =
        (book.name || "").toLowerCase().includes(q) ||
        (book.author || "").toLowerCase().includes(q) ||
        (book.genre || "").toLowerCase().includes(q);

      const stock = Number(book.stock) || 0;

      const matchesFilter =
        filter === "All" ||
        (filter === "In Stock" && stock > 5) ||
        (filter === "Low Stock" && stock > 0 && stock <= 5) ||
        (filter === "Out of Stock" && stock <= 0);

      return matchesSearch && matchesFilter;
    });
  }, [books, search, filter]);

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function handleSubmit(e) {
    e.preventDefault();

    const name = form.name.trim();
    const author = form.author.trim();

    if (!name || !author || form.price === "" || form.stock === "") {
      setMessage("Please complete all required fields.");
      return;
    }

    const price = Number(form.price);
    const stock = Number(form.stock);

    if (!Number.isFinite(price) || price < 0) {
      setMessage("Please enter a valid book price.");
      return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      setMessage("Stock must be a whole number and cannot be negative.");
      return;
    }

    const bookData = {
      name,
      author,
      genre: form.genre.trim() || "Other",
      price,
      stock,
      image: form.image.trim(),
      description: form.description.trim(),
      pages: form.pages.trim(),
      language: form.language.trim() || "English",
      publicationYear: form.publicationYear.trim(),
    };

    if (editingId !== null) {
      updateBook(editingId, bookData);
      setMessage("Book updated successfully!");
    } else {
      addBook(bookData);
      setMessage("New book added successfully!");
    }

    refreshBooks();
    resetForm();
  }

  function handleEdit(book) {
    setEditingId(book.id);

    setForm({
      name: book.name || "",
      author: book.author || "",
      genre: book.genre || "",
      price: String(book.price ?? ""),
      stock: String(book.stock ?? 0),
      image: book.image || "",
      description: book.description || "",
      pages: String(book.pages || ""),
      language: book.language || "English",
      publicationYear: String(book.publicationYear || ""),
    });

    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleDelete(book) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${book.name}"?`
    );

    if (!confirmed) return;

    deleteBook(book.id);
    refreshBooks();
    setMessage("Book deleted successfully!");

    if (editingId === book.id) resetForm();
  }

  function handleStockChange(book, amount) {
    const currentStock = Number(book.stock) || 0;
    const newStock = currentStock + amount;

    if (newStock < 0) {
      setMessage("Stock cannot be less than zero.");
      return;
    }

    updateBook(book.id, { stock: newStock });
    refreshBooks();

    setMessage(
      newStock === 0
        ? `"${book.name}" is now out of stock.`
        : `Stock updated. ${newStock} copies of "${book.name}" are available.`
    );
  }

  return (
    <div className="container-fluid py-4 px-3 px-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h2 className="fw-bold mb-1">Book & Stock Management</h2>
          <p className="text-muted mb-0">
            Add books, manage inventory and control product availability.
          </p>
        </div>
      </div>

      {message && (
        <div className="alert alert-info alert-dismissible fade show">
          {message}
          <button
            type="button"
            className="btn-close"
            onClick={() => setMessage("")}
          />
        </div>
      )}

      {/* Inventory summary */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Total Books</div>
              <h3 className="fw-bold mb-0">{books.length}</h3>
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Total Stock</div>
              <h3 className="fw-bold mb-0">{totalStock}</h3>
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Low Stock</div>
              <h3 className="fw-bold text-warning mb-0">{lowStock}</h3>
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Out of Stock</div>
              <h3 className="fw-bold text-danger mb-0">{outOfStock}</h3>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit form */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">
            {editingId !== null ? "Edit Book" : "Add New Book"}
          </h5>
        </div>

        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Book Name *
                </label>
                <input
                  className="form-control"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter book name"
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Author *
                </label>
                <input
                  className="form-control"
                  name="author"
                  value={form.author}
                  onChange={handleChange}
                  placeholder="Enter author name"
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Genre</label>
                <input
                  className="form-control"
                  name="genre"
                  value={form.genre}
                  onChange={handleChange}
                  placeholder="e.g. Investment"
                />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  Price (Rs.) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  name="price"
                  value={form.price}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  Available Stock *
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="form-control"
                  name="stock"
                  value={form.stock}
                  onChange={handleChange}
                  placeholder="Enter number of copies"
                  required
                />
                <small className="text-muted">
                  Enter 0 to mark the book Out of Stock.
                </small>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Book Image URL
                </label>
                <input
                  className="form-control"
                  name="image"
                  value={form.image}
                  onChange={handleChange}
                  placeholder="Paste image URL or project image path"
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">Pages</label>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  name="pages"
                  value={form.pages}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold">
                  Publication Year
                </label>
                <input
                  type="number"
                  min="1000"
                  max="9999"
                  className="form-control"
                  name="publicationYear"
                  value={form.publicationYear}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold">Language</label>
                <input
                  className="form-control"
                  name="language"
                  value={form.language}
                  onChange={handleChange}
                />
              </div>

              <div className="col-md-8">
                <label className="form-label fw-semibold">
                  Description
                </label>
                <textarea
                  className="form-control"
                  rows="2"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Enter a short book description"
                />
              </div>
            </div>

            {form.image && (
              <div className="mt-3">
                <small className="text-muted d-block mb-2">
                  Image preview
                </small>
                <img
                  src={form.image}
                  alt="Book preview"
                  style={{
                    width: "85px",
                    height: "110px",
                    objectFit: "cover",
                    borderRadius: "6px",
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              </div>
            )}

            <div className="d-flex flex-wrap gap-2 mt-4">
              <button type="submit" className="btn btn-primary px-4">
                {editingId !== null ? "Update Book" : "Add Book"}
              </button>

              {editingId !== null && (
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={resetForm}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Book list */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">Book Inventory</h5>
        </div>

        <div className="card-body">
          <div className="row g-3 mb-3">
            <div className="col-md-7">
              <input
                className="form-control"
                placeholder="Search by book name, author or genre..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="col-md-5">
              <select
                className="form-select"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option>All</option>
                <option>In Stock</option>
                <option>Low Stock</option>
                <option>Out of Stock</option>
              </select>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th>Book</th>
                  <th>Genre</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Stock Adjustment</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredBooks.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4 text-muted">
                      No books found.
                    </td>
                  </tr>
                ) : (
                  filteredBooks.map((book) => {
                    const stock = Number(book.stock) || 0;
                    const stockInfo = getStockInfo(stock);

                    return (
                      <tr key={book.id}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            {book.image ? (
                              <img
                                src={book.image}
                                alt={book.name}
                                style={{
                                  width: "45px",
                                  height: "60px",
                                  objectFit: "cover",
                                  borderRadius: "5px",
                                }}
                              />
                            ) : (
                              <div
                                className="bg-light d-flex align-items-center justify-content-center"
                                style={{
                                  width: "45px",
                                  height: "60px",
                                  borderRadius: "5px",
                                }}
                              >
                                <i className="bi bi-book" />
                              </div>
                            )}

                            <div>
                              <div className="fw-semibold">{book.name}</div>
                              <small className="text-muted">
                                {book.author}
                              </small>
                              <div>
                                <small className="text-muted">{book.id}</small>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td>{book.genre || "Other"}</td>
                        <td>Rs. {Number(book.price || 0).toLocaleString()}</td>
                        <td className="fw-semibold">{stock}</td>

                        <td>
                          <span
                            className={`badge ${
                              stock <= 0
                                ? "bg-danger"
                                : stock <= 5
                                  ? "bg-warning text-dark"
                                  : "bg-success"
                            }`}
                          >
                            {stockInfo.text}
                          </span>
                        </td>

                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              title="Reduce one copy"
                              onClick={() => handleStockChange(book, -1)}
                              disabled={stock <= 0}
                            >
                              −
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-success"
                              title="Add one copy"
                              onClick={() => handleStockChange(book, 1)}
                            >
                              +
                            </button>
                          </div>
                        </td>

                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleEdit(book)}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDelete(book)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="text-muted small">
            Showing {filteredBooks.length} of {books.length} books.
          </div>
        </div>
      </div>
    </div>
  );
}
