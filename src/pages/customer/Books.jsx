
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { apiRequest } from "../../services/api";
import { getStockInfo } from "../../utils/booksStore";
import { KEYS, writeString } from "../../utils/storage";
import "../../styles/books.css";

export default function Books() {
  const { isLoggedIn } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState(params.get("search") || "");
  const [category, setCategory] = useState("All");

  // Fetch books from MySQL
  async function loadBooks() {
    try {
      setLoading(true);
      setError("");

      const result = await apiRequest("/books");

      setBooks(Array.isArray(result.books) ? result.books : []);
    } catch (err) {
      setError(err.message || "Unable to load books.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBooks();
  }, []);

  const genres = useMemo(
    () => [...new Set(books.map((b) => b.genre).filter(Boolean))],
    [books]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return books.filter((b) => {
      const matchesSearch =
        (b.name || "").toLowerCase().includes(q) ||
        (b.author || "").toLowerCase().includes(q) ||
        (b.genre || "").toLowerCase().includes(q);

      return matchesSearch && (category === "All" || b.genre === category);
    });
  }, [books, search, category]);

  async function handleAddToCart(book) {
    if (!isLoggedIn) {
      writeString(KEYS.redirect, "/books");
      alert("Please login to add books to your cart.");
      navigate("/login");
      return;
    }

    try {
      const error = await addToCart(book, 1);
      if (error) {
        alert(error);
      } else {
        alert(`"${book.name}" has been added to your cart.`);
      }
    } catch (err) {
      alert(err.message || "Unable to add this book to cart.");
    }
  }

  return (
    <div className="page-books">
      <Navbar />

      <section className="books-header">
        <div className="container">
          <span>FINANCIAL LITERACY BOOKSTORE</span>
          <h1>Explore Our Books</h1>
          <p>
            Discover books covering personal finance, saving, investment, banking,
            insurance and other useful topics to improve your financial knowledge.
          </p>
        </div>
      </section>

      <section className="book-controls">
        <div className="container">
          <div className="search-box">
            <input
              type="text"
              placeholder="Search books by name, author or genre..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <i className="bi bi-search"></i>
          </div>

          <div className="category-list">
            {["All", ...genres].map((g) => (
              <button
                key={g}
                className={"category-btn" + (category === g ? " active" : "")}
                onClick={() => setCategory(g)}
              >
                {g === "All" ? "All Books" : g}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="books-section">
        <div className="container">
          {loading && (
            <div className="empty-books" style={{ display: "block" }}>
              <i className="bi bi-arrow-repeat"></i>
              <h3>Loading Books...</h3>
              <p>Please wait while we fetch books from the database.</p>
            </div>
          )}

          {!loading && error && (
            <div className="empty-books" style={{ display: "block" }}>
              <i className="bi bi-exclamation-circle"></i>
              <h3>Unable to Load Books</h3>
              <p>{error}</p>
              <button className="details-btn" onClick={loadBooks}>
                Try Again
              </button>
            </div>
          )}

          {!loading && !error && (
            <>
              <div className="row g-4">
                {filtered.map((book) => {
                  const stock = Number(book.stock) || 0;
                  const stockInfo = getStockInfo(stock);

                  let cartButton;

                  if (stock <= 0) {
                    cartButton = (
                      <button className="cart-action disabled-action" disabled>
                        Sold Out
                      </button>
                    );
                  } else if (!isLoggedIn) {
                    cartButton = (
                      <button
                        className="cart-action disabled-action"
                        disabled
                        title="Please login to add books to cart"
                      >
                        <i className="bi bi-lock me-1"></i> Login Required
                      </button>
                    );
                  } else {
                    cartButton = (
                      <button
                        className="cart-action"
                        onClick={() => handleAddToCart(book)}
                      >
                        <i className="bi bi-cart-plus me-1"></i> Add to Cart
                      </button>
                    );
                  }

                  return (
                    <div className="col-lg-3 col-md-4 col-sm-6" key={book.id}>
                      <div className="book-card">
                        <div className="book-image">
                          {book.image ? (
                            <img src={book.image} alt={book.name} />
                          ) : (
                            <div className="book-image-placeholder">
                              <i className="bi bi-book"></i>
                              <p>No Image</p>
                            </div>
                          )}

                          <span className={"stock-badge " + stockInfo.className}>
                            {stockInfo.text}
                          </span>
                        </div>

                        <div className="book-content">
                          <span className="book-genre">{book.genre || "Other"}</span>
                          <h3>{book.name}</h3>

                          <div className="book-author">
                            <i className="bi bi-person me-1"></i>
                            {book.author || "Unknown Author"}
                          </div>

                          <div className="book-price">
                            Rs. {Number(book.price || 0).toLocaleString()}
                          </div>

                          <div className="book-actions">
                            <Link
                              to={"/books/" + encodeURIComponent(book.id)}
                              className="details-btn"
                            >
                              <i className="bi bi-eye me-1"></i> Details
                            </Link>

                            {cartButton}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filtered.length === 0 && (
                <div className="empty-books" style={{ display: "block" }}>
                  <i className="bi bi-book"></i>
                  <h3>No Books Found</h3>
                  <p>Try another search or category.</p>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <Footer variant="books" />
    </div>
  );
}
