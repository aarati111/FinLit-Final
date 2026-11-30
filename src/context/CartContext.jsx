import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { apiRequest } from "../services/api";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, token } = useAuth();

  const [cart, setCartState] = useState([]);
  const [cartSummary, setCartSummary] = useState({
    itemCount: 0,
    subtotal: 0,
    deliveryCharge: 0,
    total: 0,
    adjusted: false,
    freeDeliveryThreshold: 1000,
  });

  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState("");

  const updateCartFromResponse = useCallback((data) => {
    const updatedCart = data?.cart || data;

    setCartState(
      Array.isArray(updatedCart?.items) ? updatedCart.items : []
    );

    setCartSummary({
      itemCount: Number(updatedCart?.itemCount) || 0,
      subtotal: Number(updatedCart?.subtotal) || 0,
      deliveryCharge: Number(updatedCart?.deliveryCharge) || 0,
      total: Number(updatedCart?.total) || 0,
      adjusted: Boolean(updatedCart?.adjusted),
      freeDeliveryThreshold:
        Number(updatedCart?.freeDeliveryThreshold) || 1000,
    });
  }, []);

  // Load the current customer's cart from the backend
  const refreshCart = useCallback(async () => {
    if (!sessionStorage.getItem("finlitAccessToken")) {
      setCartState([]);
      setCartSummary({
        itemCount: 0,
        subtotal: 0,
        deliveryCharge: 0,
        total: 0,
        adjusted: false,
        freeDeliveryThreshold: 1000,
      });
      return null;
    }

    setCartLoading(true);
    setCartError("");

    try {
      const result = await apiRequest("/cart");

      updateCartFromResponse(result);

      return result.cart;
    } catch (error) {
      setCartError(error.message);
      throw error;
    } finally {
      setCartLoading(false);
    }
  }, [updateCartFromResponse]);

  // Load cart when the user logs in or changes
  useEffect(() => {
    let active = true;

    if (!user || !token) {
      setCartState([]);
      setCartSummary({
        itemCount: 0,
        subtotal: 0,
        deliveryCharge: 0,
        total: 0,
        adjusted: false,
        freeDeliveryThreshold: 1000,
      });
      setCartError("");
      return;
    }

    async function loadCart() {
      setCartLoading(true);
      setCartError("");

      try {
        const result = await apiRequest("/cart");

        if (active) {
          updateCartFromResponse(result);
        }
      } catch (error) {
        if (active) {
          setCartError(error.message);
        }
      } finally {
        if (active) {
          setCartLoading(false);
        }
      }
    }

    loadCart();

    return () => {
      active = false;
    };
  }, [user?.id, token, updateCartFromResponse]);

  const cartCount = cart.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );

  // Add a book to the customer's server-side cart
  async function addToCart(book, quantity = 1) {
    if (!user || !token) {
      return "Please log in before adding books to your cart.";
    }

    const stock = Number(book.stock) || 0;

    if (stock <= 0) {
      return "This book is sold out.";
    }

    quantity = Number(quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      return "Please select a valid quantity.";
    }

    try {
      const result = await apiRequest("/cart/items", {
        method: "POST",
        body: JSON.stringify({
          bookId: book.id,
          quantity,
        }),
      });

      updateCartFromResponse(result);

      return null;
    } catch (error) {
      return error.message;
    }
  }

  // Buy Now: replace the current cart with the selected book
  async function buyNow(book, quantity = 1) {
    if (!user || !token) {
      return "Please log in before continuing.";
    }

    try {
      const result = await apiRequest("/cart/buy-now", {
        method: "POST",
        body: JSON.stringify({
          bookId: book.id,
          quantity: Number(quantity),
        }),
      });

      updateCartFromResponse(result);

      return null;
    } catch (error) {
      return error.message;
    }
  }

  // Change the quantity of an existing cart item
  async function updateQuantity(bookId, quantity) {
    try {
      const result = await apiRequest(
        `/cart/items/${encodeURIComponent(bookId)}`,
        {
          method: "PUT",
          body: JSON.stringify({
            quantity: Number(quantity),
          }),
        }
      );

      updateCartFromResponse(result);

      return result.notice || null;
    } catch (error) {
      return error.message;
    }
  }

  // Remove one book from the cart
  async function removeFromCart(bookId) {
    try {
      const result = await apiRequest(
        `/cart/items/${encodeURIComponent(bookId)}`,
        {
          method: "DELETE",
        }
      );

      updateCartFromResponse(result);

      return null;
    } catch (error) {
      return error.message;
    }
  }

  // Remove every item from the cart
  async function clearCart() {
    try {
      const result = await apiRequest("/cart", {
        method: "DELETE",
      });

      updateCartFromResponse(result);

      return null;
    } catch (error) {
      return error.message;
    }
  }

  // Validate stock and quantities before checkout
  async function validateCart() {
    try {
      const result = await apiRequest("/cart/validate");

      if (result.cart) {
        updateCartFromResponse(result);
      }

      return result;
    } catch (error) {
      return {
        valid: false,
        message: error.message,
        issues: error.issues || [],
      };
    }
  }

  // Compatibility method for pages that use setCart(nextArray).
  // It synchronizes the requested changes with the backend.
  async function setCart(nextValue) {
    const nextCart =
      typeof nextValue === "function"
        ? nextValue(cart)
        : nextValue;

    if (!Array.isArray(nextCart)) {
      return "Invalid cart data.";
    }

    const previousCart = cart;

    try {
      for (const oldItem of previousCart) {
        const newItem = nextCart.find(
          (item) => String(item.id) === String(oldItem.id)
        );

        if (!newItem) {
          await apiRequest(
            `/cart/items/${encodeURIComponent(oldItem.id)}`,
            { method: "DELETE" }
          );
        } else if (
          Number(newItem.quantity) !== Number(oldItem.quantity)
        ) {
          await apiRequest(
            `/cart/items/${encodeURIComponent(oldItem.id)}`,
            {
              method: "PUT",
              body: JSON.stringify({
                quantity: Number(newItem.quantity),
              }),
            }
          );
        }
      }

      for (const newItem of nextCart) {
        const alreadyExists = previousCart.some(
          (item) => String(item.id) === String(newItem.id)
        );

        if (!alreadyExists) {
          await apiRequest("/cart/items", {
            method: "POST",
            body: JSON.stringify({
              bookId: newItem.id,
              quantity: Number(newItem.quantity),
            }),
          });
        }
      }

      await refreshCart();

      return null;
    } catch (error) {
      await refreshCart().catch(() => {});
      return error.message;
    }
  }

  return (
    <CartContext.Provider
      value={{
        cart,
        setCart,
        cartCount,
        cartSummary,
        cartLoading,
        cartError,
        addToCart,
        buyNow,
        updateQuantity,
        removeFromCart,
        clearCart,
        refreshCart,
        validateCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);