
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../services/api";
import { money } from "../../utils/storage";
import "../../styles/checkout.css";

export default function Checkout() {
  const { cart, setCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const subtotal = cart.reduce(
    (sum, item) =>
      sum + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );

  // Display estimate only. The backend calculates the final amount.
  const delivery = subtotal > 0 && subtotal < 1000 ? 100 : 0;
  const total = subtotal + delivery;

  const [paymentMethod, setPaymentMethod] = useState("COD");

  const [form, setForm] = useState({
    fullName: user?.name || "",
    email: user?.email || "",
    phone: "",
    address: "",
    city: "",
    district: "",
    paymentReference: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function placeOrder(e) {
    e.preventDefault();
    setError("");

    if (loading) return;

    if (!cart.length) {
      setError("Your cart is empty.");
      return;
    }

    if (
      !form.fullName.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.district.trim()
    ) {
      setError("Please complete all delivery information.");
      return;
    }

    if (!/^[0-9]{10}$/.test(form.phone.trim())) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }

    if (
      paymentMethod === "QR" &&
      !form.paymentReference.trim()
    ) {
      setError("Please enter your QR payment transaction ID.");
      return;
    }

    setLoading(true);

    try {
      // Create the order using the customer's server-side cart.
      const result = await apiRequest("/orders", {
        method: "POST",
        body: JSON.stringify({
          paymentMethod:
            paymentMethod === "COD"
              ? "Cash on Delivery"
              : "QR Payment",

          delivery: {
            fullName: form.fullName.trim(),
            phone: form.phone.trim(),
            address: form.address.trim(),
            city: form.city.trim(),
            notes: `District: ${form.district.trim()}`,
          },
        }),
      });

      const order = result.order;

      // The backend has already emptied the database cart.
      // Clear the frontend cart after successful order creation.
      setCart([]);

      // Submit QR transaction details separately.
      if (paymentMethod === "QR") {
        try {
          await apiRequest(
            `/orders/${encodeURIComponent(order.orderId)}/payment`,
            {
              method: "POST",
              body: JSON.stringify({
                transactionId: form.paymentReference.trim(),
                note: "Customer submitted QR payment details.",
              }),
            }
          );

          // Update the local order object for the receipt page.
          order.payment = {
            ...order.payment,
            transactionId: form.paymentReference.trim(),
          };
        } catch (paymentError) {
          // The order was already created. Do not create it again.
          navigate("/receipt", {
            state: {
              order,
              paymentSubmissionError: paymentError.message,
            },
          });
          return;
        }
      }

      navigate("/receipt", {
        state: { order },
      });
    } catch (err) {
      setError(err.message || "Unable to place your order.");
    } finally {
      setLoading(false);
    }
  }

  if (!cart.length) {
    return (
      <div className="page-checkout">
        <Navbar />
        <div className="container py-5 text-center">
          <i className="bi bi-cart-x empty-checkout-icon"></i>
          <h2>Your cart is empty</h2>
          <p>Please add books before proceeding to checkout.</p>
          <Link to="/books" className="checkout-primary-btn">
            Browse Books
          </Link>
        </div>
        <Footer variant="simple" />
      </div>
    );
  }

  return (
    <div className="page-checkout">
      <Navbar />

      <section className="checkout-section">
        <div className="container">
          <Link to="/cart" className="checkout-back">
            <i className="bi bi-arrow-left"></i> Back to Cart
          </Link>

          <h1 className="checkout-heading">Checkout</h1>
          <p className="checkout-subheading">
            Complete your delivery details and place your order.
          </p>

          {error && (
            <div className="checkout-error">
              <i className="bi bi-exclamation-circle me-2"></i>
              {error}
            </div>
          )}

          <form onSubmit={placeOrder}>
            <div className="row g-4">
              <div className="col-lg-8">
                <div className="checkout-card">
                  <h3>
                    <i className="bi bi-person-circle me-2"></i>
                    Delivery Information
                  </h3>

                  <div className="row g-3">
                    <div className="col-md-6">
                      <label>Full Name *</label>
                      <input
                        name="fullName"
                        value={form.fullName}
                        onChange={handleChange}
                        required
                        placeholder="Enter your full name"
                      />
                    </div>

                    <div className="col-md-6">
                      <label>Email Address *</label>
                      <input
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        required
                        placeholder="example@email.com"
                      />
                    </div>

                    <div className="col-md-6">
                      <label>Phone Number *</label>
                      <input
                        name="phone"
                        value={form.phone}
                        onChange={handleChange}
                        required
                        maxLength="10"
                        placeholder="98XXXXXXXX"
                      />
                    </div>

                    <div className="col-md-6">
                      <label>City *</label>
                      <input
                        name="city"
                        value={form.city}
                        onChange={handleChange}
                        required
                        placeholder="Enter your city"
                      />
                    </div>

                    <div className="col-md-6">
                      <label>District *</label>
                      <input
                        name="district"
                        value={form.district}
                        onChange={handleChange}
                        required
                        placeholder="Enter your district"
                      />
                    </div>

                    <div className="col-12">
                      <label>Delivery Address *</label>
                      <textarea
                        name="address"
                        value={form.address}
                        onChange={handleChange}
                        required
                        rows="3"
                        placeholder="House number, street, area..."
                      />
                    </div>
                  </div>
                </div>

                <div className="checkout-card">
                  <h3>
                    <i className="bi bi-credit-card me-2"></i>
                    Payment Method
                  </h3>

                  <label className="payment-option">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="COD"
                      checked={paymentMethod === "COD"}
                      onChange={() => setPaymentMethod("COD")}
                    />
                    <div>
                      <strong>Cash on Delivery</strong>
                      <p>Pay when your books are delivered.</p>
                    </div>
                    <i className="bi bi-cash-stack"></i>
                  </label>

                  <label className="payment-option">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="QR"
                      checked={paymentMethod === "QR"}
                      onChange={() => setPaymentMethod("QR")}
                    />
                    <div>
                      <strong>QR Payment</strong>
                      <p>Pay using your mobile banking or wallet.</p>
                    </div>
                    <i className="bi bi-qr-code"></i>
                  </label>

                  {paymentMethod === "QR" && (
                    <div className="qr-payment-box">
                      <h5>Scan to Pay</h5>

                      <img
                        src={import.meta.env.BASE_URL + "qr-payment.png"}
                        alt="FinLit payment QR code"
                        className="payment-qr"
                      />

                      <p>
                        Scan the QR code using your mobile banking
                        application or supported wallet.
                      </p>

                      <label>Transaction ID *</label>
                      <input
                        name="paymentReference"
                        value={form.paymentReference}
                        onChange={handleChange}
                        required
                        placeholder="Enter transaction ID"
                      />

                      <small>
                        Your payment will remain pending until verified
                        by the administrator.
                      </small>
                    </div>
                  )}
                </div>
              </div>

              <div className="col-lg-4">
                <div className="checkout-summary">
                  <h3>Order Summary</h3>

                  {cart.map((item, index) => (
                    <div
                      className="checkout-product"
                      key={item.id || index}
                    >
                      <div>
                        <strong>{item.name}</strong>
                        <span>Quantity: {item.quantity}</span>
                      </div>

                      <strong>
                        {money(
                          Number(item.price || 0) *
                            Number(item.quantity || 1)
                        )}
                      </strong>
                    </div>
                  ))}

                  <div className="checkout-summary-row">
                    <span>Subtotal</span>
                    <strong>{money(subtotal)}</strong>
                  </div>

                  <div className="checkout-summary-row">
                    <span>Delivery</span>
                    <strong>{money(delivery)}</strong>
                  </div>

                  <div className="checkout-total">
                    <span>Total Amount</span>
                    <strong>{money(total)}</strong>
                  </div>

                  <button
                    type="submit"
                    className="place-order-btn"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm me-2"
                          role="status"
                        ></span>
                        Processing...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-check-circle me-2"></i>
                        Place Order
                      </>
                    )}
                  </button>

                  <p className="checkout-secure-note">
                    <i className="bi bi-shield-check me-1"></i>
                    Please verify your details before placing your order.
                  </p>
                </div>
              </div>
            </div>
          </form>
        </div>
      </section>

      <Footer variant="simple" />
    </div>
  );
}
