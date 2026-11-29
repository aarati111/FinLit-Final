'use strict';
const express = require('express');
const v = require('../validators/schemas');
const validate = require('../middleware/validate');
const { authenticate, requireAdmin, requireCustomer } = require('../middleware/auth');
const { authLimiter, writeLimiter } = require('../middleware/rateLimiters');

const auth = require('../controllers/auth.controller');
const books = require('../controllers/books.controller');
const cart = require('../controllers/cart.controller');
const orders = require('../controllers/orders.controller');
const grievances = require('../controllers/grievances.controller');
const admin = require('../controllers/admin.controller');

const router = express.Router();

router.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// ---------------------------------------------------------------- auth
const authRouter = express.Router();
authRouter.post('/register', authLimiter, validate(v.register), auth.register);
authRouter.post('/login', authLimiter, validate(v.login), auth.login);
authRouter.post('/admin/login', authLimiter, validate(v.login), auth.adminLogin);
authRouter.get('/me', authenticate, auth.me);
authRouter.post('/logout', authenticate, auth.logout);
router.use('/auth', authRouter);

// --------------------------------------------------------------- books
const booksRouter = express.Router();
booksRouter.get('/', validate(v.bookListQuery, 'query'), books.list);
booksRouter.get('/categories', books.categories);
booksRouter.get('/:id', validate(v.idParam, 'params'), books.getOne);
booksRouter.post('/', authenticate, requireAdmin, validate(v.bookBody), books.create);
booksRouter.put('/:id', authenticate, requireAdmin, validate(v.idParam, 'params'), validate(v.bookBody), books.update);
booksRouter.delete('/:id', authenticate, requireAdmin, validate(v.idParam, 'params'), books.remove);
router.use('/books', booksRouter);

// ---------------------------------------------------------------- cart
const cartRouter = express.Router();
cartRouter.use(authenticate, requireCustomer);
cartRouter.get('/', cart.get);
cartRouter.post('/items', validate(v.cartAdd), cart.add);
cartRouter.put('/items/:bookId', validate(v.cartBookParam, 'params'), validate(v.cartSet), cart.setQuantity);
cartRouter.delete('/items/:bookId', validate(v.cartBookParam, 'params'), cart.remove);
cartRouter.delete('/', cart.clear);
cartRouter.post('/buy-now', validate(v.cartAdd), cart.buyNow);
cartRouter.post('/validate', cart.validate);
router.use('/cart', cartRouter);

// -------------------------------------------- orders, payment, receipt
const ordersRouter = express.Router();
ordersRouter.use(authenticate, requireCustomer);
ordersRouter.post('/', writeLimiter, validate(v.placeOrder), orders.create);
ordersRouter.get('/', orders.list);
ordersRouter.get('/:orderId', validate(v.orderIdParam, 'params'), orders.getOne);
ordersRouter.post('/:orderId/cancel', writeLimiter, validate(v.orderIdParam, 'params'), orders.cancel);
ordersRouter.get('/:orderId/receipt', validate(v.orderIdParam, 'params'), orders.receipt);
ordersRouter.get('/:orderId/payment', validate(v.orderIdParam, 'params'), orders.getPayment);
ordersRouter.post('/:orderId/payment', writeLimiter, validate(v.orderIdParam, 'params'), validate(v.submitPayment), orders.submitPayment);
router.use('/orders', ordersRouter);

// ---------------------------------------------------------- grievances
const grievanceRouter = express.Router();
grievanceRouter.use(authenticate, requireCustomer);
grievanceRouter.post('/', writeLimiter, validate(v.createGrievance), grievances.create);
grievanceRouter.get('/', grievances.listMine);
grievanceRouter.get('/:grievanceId', validate(v.grievanceIdParam, 'params'), grievances.getMine);
router.use('/grievances', grievanceRouter);

// --------------------------------------------------------------- admin
const adminRouter = express.Router();
adminRouter.use(authenticate, requireAdmin);
adminRouter.get('/dashboard', admin.dashboard);

adminRouter.get('/orders', validate(v.adminListQuery, 'query'), admin.listOrders);
adminRouter.get('/orders/:orderId', validate(v.orderIdParam, 'params'), admin.getOrder);
adminRouter.patch('/orders/:orderId/status', validate(v.orderIdParam, 'params'), validate(v.updateOrderStatus), admin.updateOrderStatus);

adminRouter.get('/payments', validate(v.adminListQuery, 'query'), admin.listPayments);
adminRouter.post('/payments/:reference/verify', validate(v.referenceParam, 'params'), validate(v.verifyPayment), admin.verifyPayment);
adminRouter.post('/payments/:reference/reject', validate(v.referenceParam, 'params'), validate(v.rejectPayment), admin.rejectPayment);

adminRouter.get('/customers', admin.listCustomers);

adminRouter.get('/grievances', validate(v.adminListQuery, 'query'), grievances.listAll);
adminRouter.patch('/grievances/:grievanceId', validate(v.grievanceIdParam, 'params'), validate(v.updateGrievance), grievances.respond);

adminRouter.get('/reports/:type', validate(v.reportType, 'params'), validate(v.reportQuery, 'query'), admin.report);
router.use('/admin', adminRouter);

module.exports = router;
