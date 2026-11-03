
import { Link, useLocation } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { money } from "../../utils/storage";
import "../../styles/checkout.css";

export default function OrderConfirmation() {
  const location = useLocation();

  const order =
    location.state?.order ||
    JSON.parse(localStorage.getItem("finlit_last_order") || "null");

  if (!order) {
    return (
      <div className="page-checkout">
        <Navbar />
        <div className="container py-5 text-center">
          <h2>No order found</h2>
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
          <div className="checkout-card text-center">
            <i
              className="bi bi-check-circle-fill"
              style={{ fontSize: 65, color: "#198754" }}
            ></i>

            <h1 className="mt-3">Order Placed Successfully!</h1>

            <p className="text-muted">
              Thank you for shopping with FinLit.
            </p>

            <h4>Order ID: {order.orderId}</h4>

            <hr />

            <h5>Order Details</h5>

            {order.items.map((item, index) => (
              <div
                className="checkout-product text-start"
                key={item.id || index}
              >
                <div>
                  <strong>{item.name}</strong>
                  <span>Quantity: {item.quantity}</span>
                </div>

                <strong>
                  {money(item.price * item.quantity)}
                </strong>
              </div>
            ))}

            <div className="checkout-summary-row">
              <span>Subtotal</span>
              <strong>{money(order.subtotal)}</strong>
            </div>

            <div className="checkout-summary-row">
              <span>Delivery</span>
              <strong>{money(order.delivery)}</strong>
            </div>

            <div className="checkout-total">
              <span>Total Amount</span>
              <strong>{money(order.total)}</strong>
            </div>

            <p className="mt-4">
              Payment Method: <strong>{order.paymentMethod === "COD" ? "Cash on Delivery" : "QR Payment"}</strong>
            </p>

            <p>
              Payment Status: <strong>{order.paymentStatus}</strong>
            </p>

            <p>
              Order Status: <strong>{order.orderStatus}</strong>
            </p>

            {order.paymentMethod === "COD" && (
              <p className="text-muted">
                Please pay when your books are delivered.
              </p>
            )}

            {order.paymentMethod === "QR" && (
              <p className="text-muted">
                Your QR payment reference has been submitted.
                The administrator will verify your payment.
              </p>
            )}

            <Link to="/books" className="checkout-primary-btn">
              Continue Shopping
            </Link>
          </div>
        </div>
      </section>

      <Footer variant="simple" />
    </div>
  );
}
