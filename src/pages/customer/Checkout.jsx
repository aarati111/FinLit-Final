
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { money, KEYS, read, write } from "../../utils/storage";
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

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function placeOrder(e) {
    e.preventDefault();
    setError("");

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

    if (paymentMethod === "QR" && !form.paymentReference.trim()) {
      setError("Please enter your QR payment reference number.");
      return;
    }

    const orderId =
      "FIN" + Date.now().toString().slice(-8);

    const order = {
      orderId,
      customer: {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        city: form.city,
        district: form.district,
      },
      items: cart.map((item) => ({
        id: item.id,
        name: item.name,
        author: item.author,
        price: Number(item.price || 0),
        quantity: Number(item.quantity || 1),
        image: item.image || "",
      })),
      subtotal,
      delivery,
      total,
      paymentMethod,
      paymentReference:
        paymentMethod === "QR" ? form.paymentReference : "",
      paymentStatus:
        paymentMethod === "COD"
          ? "Pending - Cash on Delivery"
          : "Pending Verification",
      orderStatus: "Pending",
      createdAt: new Date().toISOString(),
    };

    // Save orders in localStorage for the frontend demo.
   
const savedOrders = read(KEYS.orders, []);

savedOrders.push({
  ...order,
  // Add these top-level fields for adminData.js
  userName: order.customer.fullName,
  email: order.customer.email,
  userEmail: order.customer.email,
  phone: order.customer.phone,
});

write(KEYS.orders, savedOrders);


    localStorage.setItem(
      "finlit_last_order",
      JSON.stringify(order)
    );

    // Clear the cart after order creation.
    setCart([]);

    navigate("/receipt", { state: { order } });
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

                      <label>Payment Reference Number *</label>
                      <input
                        name="paymentReference"
                        value={form.paymentReference}
                        onChange={handleChange}
                        required
                        placeholder="Enter transaction reference"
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
                    <div className="checkout-product" key={item.id || index}>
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

                  <button type="submit" className="place-order-btn">
                    <i className="bi bi-check-circle me-2"></i>
                    Place Order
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
