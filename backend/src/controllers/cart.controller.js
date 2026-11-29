'use strict';
const asyncHandler = require('../utils/asyncHandler');
const cart = require('../services/cart.service');

const get = asyncHandler(async (req, res) => res.json({ cart: await cart.getCart(req.user.id) }));

const add = asyncHandler(async (req, res) => {
  const { bookId, quantity } = req.body;
  res.status(201).json({ cart: await cart.addItem(req.user.id, bookId, quantity) });
});

const setQuantity = asyncHandler(async (req, res) => {
  const { cart: updated, notice } = await cart.setQuantity(req.user.id, req.params.bookId, req.body.quantity);
  res.json({ cart: updated, notice });
});

const remove = asyncHandler(async (req, res) => res.json({ cart: await cart.removeItem(req.user.id, req.params.bookId) }));

const clear = asyncHandler(async (req, res) => res.json({ cart: await cart.clearCart(req.user.id) }));

const buyNow = asyncHandler(async (req, res) => {
  const { bookId, quantity } = req.body;
  res.status(201).json({ cart: await cart.buyNow(req.user.id, bookId, quantity) });
});

const validate = asyncHandler(async (req, res) => res.json(await cart.validateCart(req.user.id)));

module.exports = { get, add, setQuantity, remove, clear, buyNow, validate };
