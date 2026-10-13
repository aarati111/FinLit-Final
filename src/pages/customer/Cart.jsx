import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { useCart } from "../../context/CartContext";
import { getBooks } from "../../utils/booksStore";
import { money } from "../../utils/storage";
import "../../styles/cart.css";

// Same rules as syncCartWithBooks() in your old cart.html: drop books that were
// deleted or sold out, refresh name/price/image, and limit quantity to stock (max 10).
function syncCartWithBooks(cart, books) {
  if (!books.length) return cart;
  const valid = [];
  cart.forEach((item) => {
    if (!item.id) return valid.push(item);
    const book = books.find((b) => String(b.id) === String(item.id));
    if (!book) return;
    const stock = Number(book.stock) || 0;
    if (stock <= 0) return;

    let quantity = Number(item.quantity) || 0;
    if (quantity > stock) quantity = stock;
    if (quantity > 10) quantity = 10;
    if (quantity > 0) {
      valid.push({
        ...item,
        name: book.name,
        author: book.author || "",
        genre: book.genre || "",
        price: Number(book.price) || 0,
        image: book.image || "",
        quantity,
      });
    }
  });
  return valid;
}

export default function Cart() {
  const { cart, setCart } = useCart();
  const navigate = useNavigate();
  const [books] = useState(getBooks);
  const [warning, setWarning] = useState(false);

  // Run once when the page opens.
  useEffect(() => {
    const synced = syncCartWithBooks(cart, books);
    const changed =
      synced.length !== cart.length ||
      synced.some((s, i) => Number(s.quantity) !== Number(cart[i]?.quantity));
    if (changed) {
      setCart(synced);
      setWarning(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stockOf = (item) => {
    const book = books.find((b) => String(b.id) === String(item.id));
    return book ? Number(book.stock) || 0 : 999;
  };
  const maxFor = (item) => Math.min(Math.max(stockOf(item), 1), 10);

  function setQuantity(index, value) {
    const item = cart[index];
    if (!item) return;
    const max = maxFor(item);
    let quantity = Number(value) || 1;
    if (quantity < 1) quantity = 1;
    if (quantity > max) {
      quantity = max;
      alert(`Only ${stockOf(item)} copy/copies are currently available.`);
    }
    setCart(cart.map((c, i) => (i === index ? { ...c, quantity } : c)));
  }

  function removeItem(index) {
    const item = cart[index];
    if (!item) return;
    if (!confirm(`Remove "${item.name}" from your cart?`)) return;
    setCart(cart.filter((_, i) => i !== index));
  }

  const subtotal = cart.reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0);
  const delivery = subtotal > 0 && subtotal < 1000 ? 100 : 0;
  const total = subtotal + delivery;

  function goToCheckout() {
    const synced = syncCartWithBooks(cart, books);
    if (!synced.length) return alert("Your cart is empty.");

    for (const item of synced) {
      if (!item.id) continue;
      const book = books.find((b) => String(b.id) === String(item.id));
      if (!book) return alert(`"${item.name}" is no longer available.`);
      const stock = Number(book.stock) || 0;
      if (Number(item.quantity) > stock) {
        return alert(`Only ${stock} copy/copies of "${book.name}" are available.`);
      }
    }
    navigate("/checkout");
  }

  return (
    <div className="page-cart">
      <Navbar />

      <section className="cart-section">
        <div className="container">
          <h1 className="page-title">Shopping Cart</h1>
          <p className="page-subtitle">Review your selected books before checkout.</p>

          {warning && (
            <div>
              <div className="warning-box">
                <i className="bi bi-info-circle me-1"></i>
                Your cart was updated because some book quantities changed based on current stock availability.
              </div>
            </div>
          )}

          <div className="row g-4">
            <div className="col-lg-8">
              <div className="cart-card">
                {!cart.length ? (
                  <div className="empty-cart">
                    <i className="bi bi-cart-x"></i>
                    <h3>Your cart is empty</h3>
                    <p>Add some financial literacy books to get started.</p>
                    <Link to="/books" className="browse-btn">Browse Books</Link>
                  </div>
                ) : (
                  cart.map((item, index) => {
                    const stock = stockOf(item);
                    const quantity = Number(item.quantity) || 1;
                    const itemPrice = Number(item.price) || 0;

                    let stockClass = "stock-ok", stockText = stock + " available";
                    if (stock <= 5) { stockClass = "stock-low"; stockText = stock + " left"; }
                    if (stock <= 0) { stockClass = "stock-out"; stockText = "Sold Out"; }

                    return (
                      <div className="cart-item" key={item.id || index}>
                        <div className="book-image">
                          {item.image ? (
                            <img src={item.image} alt={item.name} />
                          ) : (
                            <i className="bi bi-book book-placeholder"></i>
                          )}
                        </div>

                        <div className="item-info">
                          <h5>{item.name}</h5>
                          <div className="item-author">{item.author ? "By " + item.author : ""}</div>
                          <div className="item-price">{money(itemPrice)}</div>
                          <div className={"stock-text " + stockClass}>
                            <i className="bi bi-box-seam me-1"></i> {stockText}
                          </div>
                        </div>

                        <div className="quantity-box">
                          <button type="button" onClick={() => setQuantity(index, quantity - 1)}>−</button>
                          <input
                            type="number"
                            value={quantity}
                            min="1"
                            max={maxFor(item)}
                            onChange={(e) => setQuantity(index, e.target.value)}
                          />
                          <button type="button" onClick={() => setQuantity(index, quantity + 1)}>+</button>
                        </div>

                        <div className="item-total">{money(itemPrice * quantity)}</div>

                        <button type="button" className="remove-btn" title="Remove" onClick={() => removeItem(index)}>
                          <i className="bi bi-trash3"></i>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="col-lg-4">
              <div className="summary-card">
                <h3 className="summary-title">Order Summary</h3>
                <div className="summary-row"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
                <div className="summary-row"><span>Delivery</span><strong>{money(delivery)}</strong></div>
                <div className="summary-row total"><span>Total</span><strong>{money(total)}</strong></div>

                <button className="checkout-btn" onClick={goToCheckout} disabled={subtotal <= 0}>
                  <i className="bi bi-credit-card me-2"></i> Proceed to Checkout
                </button>
                <Link to="/books" className="continue-btn">
                  <i className="bi bi-arrow-left me-1"></i> Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer variant="simple" />
    </div>
  );
}
