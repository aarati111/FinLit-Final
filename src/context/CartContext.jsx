import { createContext, useContext, useState } from "react";
import { KEYS, read, write } from "../utils/storage";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cart, setCartState] = useState(() => read(KEYS.cart, []));

  function setCart(next) {
    setCartState(next);
    write(KEYS.cart, next);
  }

  const cartCount = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  const toItem = (book, quantity) => ({
    id: book.id,
    name: book.name,
    author: book.author || "",
    genre: book.genre || "",
    price: Number(book.price) || 0,
    quantity,
    image: book.image || "",
  });

  // Returns an error message string, or null when the book was added.
  function addToCart(book, quantity = 1) {
    const stock = Number(book.stock) || 0;
    if (stock <= 0) return "This book is sold out.";
    if (quantity > stock) return `Only ${stock} copy/copies are available.`;

    const existing = cart.find((item) => item.id === book.id);
    if (existing) {
      const newQuantity = (Number(existing.quantity) || 0) + quantity;
      if (newQuantity > stock) {
        return quantity === 1
          ? "You cannot add more than the available stock."
          : `Only ${stock} copy/copies of this book are available.`;
      }
      setCart(cart.map((i) => (i.id === book.id ? { ...i, quantity: newQuantity } : i)));
    } else {
      setCart([...cart, toItem(book, quantity)]);
    }
    return null;
  }

  // "Buy Now" replaces the whole cart with this one book.
  function buyNow(book, quantity) {
    setCart([toItem(book, quantity)]);
  }

  return (
    <CartContext.Provider value={{ cart, setCart, cartCount, addToCart, buyNow }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
