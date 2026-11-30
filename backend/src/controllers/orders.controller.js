'use strict';
const asyncHandler = require('../utils/asyncHandler');
const orders = require('../services/order.service');
const payments = require('../services/payment.service');

// ----- customer orders
const create = asyncHandler(async (req, res) => {
  const order = await orders.placeOrder(
    req.user,
    req.body.delivery,
    req.body.paymentMethod
  );

  res.status(201).json({
    message: 'Order placed successfully.',
    order,
  });
});

const list = asyncHandler(async (req, res) => res.json({ orders: await orders.listOrdersForUser(req.user.id) }));

const getOne = asyncHandler(async (req, res) =>
  res.json({ order: await orders.getOrderDetail(req.params.orderId, { userId: req.user.id }) })
);

const cancel = asyncHandler(async (req, res) =>
  res.json({ message: 'Order cancelled.', order: await orders.cancelOrderByCustomer(req.user, req.params.orderId) })
);

const receipt = asyncHandler(async (req, res) =>
  res.json({ receipt: await orders.buildReceipt(req.user, req.params.orderId) })
);

// ----- customer payment
const getPayment = asyncHandler(async (req, res) =>
  res.json(await payments.getPaymentForCustomer(req.user.id, req.params.orderId))
);

const submitPayment = asyncHandler(async (req, res) => {
  const result = await payments.submitCustomerPayment(req.user.id, req.params.orderId, req.body);
  res.json({
    message: 'Thank you. Your payment details were sent. The store will verify the payment shortly.',
    ...result,
  });
});

module.exports = { create, list, getOne, cancel, receipt, getPayment, submitPayment };
