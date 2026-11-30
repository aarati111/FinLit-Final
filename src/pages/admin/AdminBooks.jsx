
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../services/api";
import { getStockInfo } from "../../utils/booksStore";
import "../../styles/admin-books.css";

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

function makeBookPayload(form) {
  return {
    name: form.name.trim(),
    author: form.author.trim(),
    genre: form.genre.trim() || "Other",
    price: Number(form.price),
    stock: Number(form.stock),
    image: form.image.trim(),
    description: form.description.trim(),
    pages: form.pages === "" ? null : Number(form.pages),
    language: form.language.trim() || "English",
    publicationYear:
      form.publicationYear === ""
        ? null
        : Number(form.publicationYear),
  };
}

export default function AdminBooks() {
  const [books, setBooks] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [message, setMessage] = useState("");
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyBookId, setBusyBookId] = useState(null);

  // Load books directly from MySQL through the backend.
  async function refreshBooks() {
    try {
      const result = await apiRequest("/books");
      setBooks(result.books || []);
    } catch (error) {
      console.error("Could not load books:", error);
      setMessage(error.message || "Unable to load books from the server.");
    } finally {
      setLoadingBooks(false);
    }
  }

  useEffect(() => {
    refreshBooks();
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
    setForm((current) => ({
      ...current,
      [e.target.name]: e.target.value,
    }));
  }

  // Upload and compress a book cover image.
  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select an image file.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Please choose an image smaller than 5 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        const maxSide = 700;
        const scale = Math.min(
          1,
          maxSide / Math.max(image.width, image.height)
        );

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));

        const context = canvas.getContext("2d");

        if (!context) {
          setMessage("Could not process this image. Please try another file.");
          return;
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        context.drawImage(
          image,
          0,
          0,
          canvas.width,
          canvas.height
        );

        const compressedImage = canvas.toDataURL("image/jpeg", 0.78);

        if (compressedImage.length > 600000) {
          setMessage(
            "This image is still too large. Please choose a smaller image."
          );
          return;
        }

        setForm((current) => ({
          ...current,
          image: compressedImage,
        }));

        setMessage("Book cover selected. Save the book to apply the image.");
      };

      image.onerror = () => {
        setMessage("Could not read this image. Please try another file.");
      };

      image.src = reader.result;
    };

    reader.onerror = () => {
      setMessage("Could not upload this image. Please try again.");
    };

    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function removeBookImage() {
    setForm((current) => ({
      ...current,
      image: "",
    }));

    setMessage("Book cover removed. Save the book to apply the change.");
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  // Add or update a book in MySQL.
  async function handleSubmit(e) {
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

    if (
      form.pages !== "" &&
      (!Number.isInteger(Number(form.pages)) || Number(form.pages) < 1)
    ) {
      setMessage("Pages must be a positive whole number.");
      return;
    }

    if (
      form.publicationYear !== "" &&
      (!Number.isInteger(Number(form.publicationYear)) ||
        Number(form.publicationYear) < 1000 ||
        Number(form.publicationYear) > 2200)
    ) {
      setMessage("Please enter a publication year between 1000 and 2200.");
      return;
    }

    const bookData = makeBookPayload(form);

    try {
      setSaving(true);
      setMessage("");

      if (editingId !== null) {
        await apiRequest(`/books/${encodeURIComponent(editingId)}`, {
          method: "PUT",
          body: JSON.stringify(bookData),
        });

        setMessage("Book updated successfully!");
      } else {
        await apiRequest("/books", {
          method: "POST",
          body: JSON.stringify(bookData),
        });

        setMessage("New book added successfully!");
      }

      resetForm();
      await refreshBooks();
    } catch (error) {
      console.error("Book save error:", error);
      setMessage(error.message || "Unable to save the book.");
    } finally {
      setSaving(false);
    }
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
      pages: book.pages ? String(book.pages) : "",
      language: book.language || "English",
      publicationYear: book.publicationYear
        ? String(book.publicationYear)
        : "",
    });

    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Delete a book from MySQL.
  async function handleDelete(book) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${book.name}"?`
    );

    if (!confirmed) return;

    try {
      setBusyBookId(book.id);

      await apiRequest(`/books/${encodeURIComponent(book.id)}`, {
        method: "DELETE",
      });

      await refreshBooks();
      setMessage("Book deleted successfully!");

      if (editingId === book.id) {
        resetForm();
      }
    } catch (error) {
      console.error("Book delete error:", error);
      setMessage(error.message || "Unable to delete the book.");
    } finally {
      setBusyBookId(null);
    }
  }

  // Change stock directly in MySQL.
  async function handleStockChange(book, amount) {
    const currentStock = Number(book.stock) || 0;
    const newStock = currentStock + amount;

    if (newStock < 0) {
      setMessage("Stock cannot be less than zero.");
      return;
    }

    try {
      setBusyBookId(book.id);

      await apiRequest(`/books/${encodeURIComponent(book.id)}`, {
        method: "PUT",
        body: JSON.stringify({
          name: book.name,
          author: book.author,
          genre: book.genre || "Other",
          price: Number(book.price),
          stock: newStock,
          image: book.image || "",
          description: book.description || "",
          pages: book.pages === "" ? null : book.pages,
          language: book.language || "English",
          publicationYear:
            book.publicationYear === ""
              ? null
              : book.publicationYear,
        }),
      });

      await refreshBooks();

      setMessage(
        newStock === 0
          ? `"${book.name}" is now out of stock.`
          : `Stock updated. ${newStock} copies of "${book.name}" are available.`
      );
    } catch (error) {
      console.error("Stock update error:", error);
      setMessage(error.message || "Unable to update stock.");
    } finally {
      setBusyBookId(null);
    }
  }

  return (
    <div className="admin-books-page container-fluid py-4 px-3 px-md-4">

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

      {/* Inventory Summary */}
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

      {/* Add / Edit Book Form */}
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
                <label className="form-label fw-semibold">Book Name *</label>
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
                <label className="form-label fw-semibold">Author *</label>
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
                <label className="form-label fw-semibold">Price (Rs.) *</label>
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

              {/* Book Image Upload */}
              <div className="col-md-6">
                <label className="form-label fw-semibold">
                  Upload Book Cover
                </label>

                <input
                  type="file"
                  className="form-control"
                  accept="image/*"
                  onChange={handleImageUpload}
                />

                <small className="text-muted">
                  Select JPG, PNG or another image format.
                  Maximum file size: 5 MB. The image will be resized before saving.
                </small>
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
                  max="2200"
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
                <label className="form-label fw-semibold">Description</label>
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

            {/* Image Preview */}
            {form.image && (
              <div className="mt-3">
                <small className="text-muted d-block mb-2">
                  Book Cover Preview
                </small>

                <div className="d-flex align-items-start gap-3">
                  <img
                    src={form.image}
                    alt="Book cover preview"
                    style={{
                      width: "100px",
                      height: "135px",
                      objectFit: "contain",
                      background: "#f8f9fa",
                      border: "1px solid #dee2e6",
                      borderRadius: "6px",
                    }}
                  />

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={removeBookImage}
                  >
                    Remove Image
                  </button>
                </div>
              </div>
            )}

            <div className="d-flex flex-wrap gap-2 mt-4">

              <button
                type="submit"
                className="btn btn-primary px-4"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId !== null
                    ? "Update Book"
                    : "Add Book"}
              </button>

              {editingId !== null && (
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel Edit
                </button>
              )}

            </div>

          </form>
        </div>
      </div>

      {/* Book Inventory */}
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

                {loadingBooks ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4 text-muted">
                      Loading books from database...
                    </td>
                  </tr>
                ) : filteredBooks.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4 text-muted">
                      No books found.
                    </td>
                  </tr>
                ) : (
                  filteredBooks.map((book) => {
                    const stock = Number(book.stock) || 0;
                    const stockInfo = getStockInfo(stock);
                    const rowBusy = busyBookId === book.id;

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

                        <td>
                          Rs. {Number(book.price || 0).toLocaleString()}
                        </td>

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
                              disabled={stock <= 0 || rowBusy}
                            >
                              −
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-success"
                              title="Add one copy"
                              onClick={() => handleStockChange(book, 1)}
                              disabled={rowBusy}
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
                              disabled={rowBusy}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDelete(book)}
                              disabled={rowBusy}
                            >
                              {rowBusy ? "Please wait..." : "Delete"}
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
