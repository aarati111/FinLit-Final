'use strict';
const { z } = require('zod');

// ---------- reusable pieces
const text = (label, min, max) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

const optionalText = (label, max) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));

const email = z
  .string({ error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .max(150, 'Email is too long.')
  .email('Please enter a valid email address.');

const phone = z
  .string({ error: 'Phone number is required.' })
  .trim()
  .regex(/^\+?[0-9][0-9\s-]{6,18}$/, 'Please enter a valid phone number (digits, spaces or dashes).');

// bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently cut.
const password = z
  .string({ error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.');

const bookId = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{1,20}$/, 'Invalid book id.');

// ---------- auth
const register = z.object({
  name: text('Name', 2, 100),
  email,
  phone,
  password,
});
const login = z.object({
  email,
  password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(200),
});

// ---------- books
const IMAGE_MAX = 600_000; // characters; keeps the JSON request body small
const image = z
  .string()
  .trim()
  .max(IMAGE_MAX, 'Image is too large. Use an image under about 400 KB or paste an image URL.')
  .refine(
    (v) => v === '' || /^https?:\/\/\S+$/i.test(v) || /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v),
    'Image must be an http(s) URL or an uploaded PNG, JPG, WEBP or GIF.'
  )
  .optional()
  .default('');

const optionalInt = (label, min, max) =>
  z
    .union([
      z.literal(''),
      z.null(),
      z.coerce.number().int(`${label} must be a whole number.`).min(min, `${label} must be at least ${min}.`).max(max, `${label} must be at most ${max}.`),
    ])
    .optional()
    .transform((v) => (v === '' || v === null || v === undefined ? null : v));

const bookBody = z.object({
  name: text('Book name', 2, 200),
  author: text('Author', 2, 120),
  genre: text('Genre', 2, 60),
  price: z.coerce.number({ error: 'Price must be a number.' }).min(0, 'Price cannot be negative.').max(1_000_000, 'Price is too high.'),
  stock: z.coerce.number({ error: 'Stock must be a number.' }).int('Stock must be a whole number.').min(0, 'Stock cannot be negative.').max(1_000_000, 'Stock is too high.'),
  pages: optionalInt('Pages', 1, 20000),
  language: z.string().trim().max(40).optional().transform((v) => v || 'English'),
  publicationYear: optionalInt('Publication year', 1000, 2200),
  description: z.string().trim().max(5000, 'Description is too long.').optional().default(''),
  image,
});

const bookListQuery = z.object({
  search: z.string().trim().max(100).optional().default(''),
  category: z.string().trim().max(60).optional().default(''),
});

const idParam = z.object({ id: bookId });

// ---------- cart
const cartAdd = z.object({ bookId, quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1.').max(1000).default(1) });
const cartSet = z.object({ quantity: z.coerce.number({ error: 'Quantity must be a number.' }).int().min(1, 'Quantity must be at least 1.').max(1000) });
const cartBookParam = z.object({ bookId });

// ---------- orders
const delivery = z.object({
  fullName: text('Full name', 2, 100),
  phone,
  address: text('Address', 5, 255),
  city: text('City', 2, 80),
  notes: optionalText('Delivery notes', 500),
});
const placeOrder = z.object({
  delivery,
  paymentMethod: z
    .enum(['Cash on Delivery', 'QR Payment'])
    .default('Cash on Delivery'),
});

const orderIdParam = z.object({ orderId: z.string().trim().regex(/^FL-[0-9]{8}-[A-Z0-9]{5}$/, 'Invalid order id.') });

const ORDER_STATUSES = ['Processing', 'Shipped', 'Out for Delivery', 'Delivered'];
const updateOrderStatus = z.object({
  status: z.enum(ORDER_STATUSES, { error: `Status must be one of: ${ORDER_STATUSES.join(', ')}.` }),
  note: optionalText('Note', 255),
});

// ---------- payments
const submitPayment = z.object({
  transactionId: text('Transaction ID', 4, 100).regex(/^[A-Za-z0-9._\-/ ]+$/, 'Transaction ID may only contain letters, numbers and . _ - /'),
  note: optionalText('Note', 255),
});
const referenceParam = z.object({ reference: z.string().trim().regex(/^PAY-[0-9]{8}-[A-Z0-9]{8}$/, 'Invalid payment reference.') });
const verifyPayment = z.object({
  transactionId: text('Transaction ID', 4, 100).regex(/^[A-Za-z0-9._\-/ ]+$/, 'Transaction ID may only contain letters, numbers and . _ - /'),
  amountReceived: z.coerce.number({ error: 'Enter the amount you received.' }).min(0).max(100_000_000),
  note: optionalText('Note', 255),
});
const rejectPayment = z.object({ note: text('Reason', 3, 255) });

// ---------- grievances
const GRIEVANCE_CATEGORIES = ['Order', 'Payment', 'Delivery', 'Book Quality', 'Account', 'Other'];
const GRIEVANCE_STATUSES = ['Pending', 'In Progress', 'Resolved'];
const createGrievance = z.object({
  category: z.enum(GRIEVANCE_CATEGORIES, {
    error: `Category must be one of: ${GRIEVANCE_CATEGORIES.join(', ')}.`,
  }),
  subject: z
  .string({ error: 'Subject is required.' })
  .trim()
  .min(3, 'Subject must be at least 3 characters.')
  .max(150, 'Subject is too long.'),

message: z
  .string({ error: 'Message is required.' })
  .trim()
  .min(10, 'Message must be at least 10 characters.')
  .max(3000, 'Message is too long.'),
  orderId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^FL-[0-9]{8}-[A-Z0-9]{5}$/.test(v), 'Invalid order id.'),
});
const updateGrievance = z
  .object({
    status: z.enum(GRIEVANCE_STATUSES, { error: `Status must be one of: ${GRIEVANCE_STATUSES.join(', ')}.` }),
    response: z.string().trim().max(3000, 'Response is too long.').optional().transform((v) => (v ? v : null)),
  })
  .refine((d) => d.status !== 'Resolved' || d.response, { message: 'Please write a response before marking a complaint as Resolved.', path: ['response'] });
const grievanceIdParam = z.object({ grievanceId: z.string().trim().regex(/^GRV-[0-9]{8}-[A-Z0-9]{5}$/, 'Invalid grievance id.') });

// ---------- admin lists / reports
const dateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Dates must look like 2026-11-22.')
  .optional();
const reportQuery = z.object({ from: dateOnly, to: dateOnly });
const adminListQuery = z.object({
  search: z.string().trim().max(100).optional().default(''),
  status: z.string().trim().max(30).optional().default(''),
  paymentStatus: z.string().trim().max(30).optional().default(''),
});
const reportType = z.object({ type: z.enum(['overview', 'sales', 'payments', 'customers', 'inventory', 'grievances']) });

module.exports = {
  ORDER_STATUSES,
  GRIEVANCE_CATEGORIES,
  GRIEVANCE_STATUSES,
  register,
  login,
  bookBody,
  bookListQuery,
  idParam,
  cartAdd,
  cartSet,
  cartBookParam,
  placeOrder,
  orderIdParam,
  updateOrderStatus,
  submitPayment,
  referenceParam,
  verifyPayment,
  rejectPayment,
  createGrievance,
  updateGrievance,
  grievanceIdParam,
  reportQuery,
  reportType,
  adminListQuery,
};
