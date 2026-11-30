// Full-stack UI test: the real React app (jsdom) <-> real Express API <-> real MySQL.
// It starts its own backend on port 5001 with a throw-away database (finlit_e2e).
//   npm run test:ui        (MySQL must be running and backend/.env must have the DB login)
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { spawn, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BACKEND = path.join(ROOT, 'backend')
const PORT = 5001
const ADMIN = { email: 'e2e-admin@test.local', password: 'E2e-Admin-2026!' }
const env = {
  ...process.env,
  NODE_ENV: 'test',
  PORT: String(PORT),
  DB_NAME: 'finlit_e2e',
  BCRYPT_ROUNDS: '4',
  CLIENT_ORIGIN: 'http://localhost:5173',
  ADMIN_EMAIL: ADMIN.email,
  ADMIN_PASSWORD: ADMIN.password,
  JWT_SECRET: process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
}

let server
let App

async function waitForApi() {
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`http://localhost:${PORT}/api/health`)).ok) return
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('backend did not start')
}

beforeAll(async () => {
  const setup = spawnSync('node', ['scripts/setup-db.js', '--reset'], { cwd: BACKEND, env, encoding: 'utf8' })
  if (setup.status !== 0) throw new Error('db setup failed:\n' + setup.stdout + setup.stderr)
  server = spawn('node', ['src/server.js'], { cwd: BACKEND, env, stdio: 'ignore' })
  await waitForApi()
  vi.stubEnv('VITE_API_URL', `http://localhost:${PORT}/api`)
  App = (await import('../src/App.jsx')).default
})

afterAll(() => {
  if (server) server.kill()
})

beforeEach(() => {
  vi.spyOn(window, 'alert').mockImplementation(() => {})
  vi.spyOn(window, 'confirm').mockImplementation(() => true)
})

const user = () => userEvent.setup()
function visit(url) {
  cleanup()
  window.history.pushState({}, '', url)
  return render(<App />)
}
// first match (text such as a total can legitimately appear in several places)
const text = async (re, opts) => (await screen.findAllByText(re, opts, { timeout: 8000 }))[0]
const clearSession = () => { sessionStorage.clear(); localStorage.clear() }

const CUSTOMER = { name: 'Asha Rai', email: 'asha@test.local', phone: '9841234567', password: 'Passw0rd!x' }
let orderId, paymentRef

describe('FinLit full journey (React + API + MySQL)', () => {
  it('registers a customer and lands logged in', async () => {
    clearSession()
    const u = user()
    visit('/register')
    await u.type(await screen.findByPlaceholderText('Enter your full name'), CUSTOMER.name)
    await u.type(screen.getByPlaceholderText('Enter your email'), CUSTOMER.email)
    await u.type(screen.getByPlaceholderText(/9812345678/), CUSTOMER.phone)
    await u.type(screen.getByPlaceholderText(/At least 8 characters/), CUSTOMER.password)
    await u.type(screen.getByPlaceholderText('Re-enter your password'), CUSTOMER.password)
    await u.click(screen.getByRole('button', { name: /create account/i }))
    await text(/Account created/i)
    await waitFor(() => expect(window.location.pathname).toBe('/'), { timeout: 5000 })
    expect(sessionStorage.getItem('finlitToken')).toBeTruthy()
  })

  it('shows books from MySQL and validates the session on reload', async () => {
    visit('/books')
    await text('Personal Finance for Beginners')
    await text('Banking Basics')
    // a fresh page load with only a token must restore the user via /auth/me
    expect(await text(new RegExp(CUSTOMER.name.split(' ')[0]))).toBeTruthy()
  })

  it('searches books', async () => {
    const u = user()
    visit('/books')
    await text('Banking Basics')
    await u.type(screen.getByPlaceholderText(/Search books/), 'Sarah')
    await text('The Art of Saving Money')
    await waitFor(() => expect(screen.queryByText('Banking Basics')).toBeNull())
  })

  it('adds books to the cart, changes quantity, and the totals come from the server', async () => {
    const u = user()
    visit('/books')
    await text('Banking Basics')
    const card = screen.getByText('Banking Basics').closest('.col-md-6, .col-lg-3, .col-md-4, .col-lg-4, .col-xl-3') || document.body
    await u.click(within(card).getAllByRole('button', { name: /add to cart/i })[0])
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringMatching(/added to your cart/i)))

    visit('/cart')
    await text('Banking Basics')
    await text('Order Summary')
    // 1 x Rs.550 -> delivery Rs.100 -> total Rs.650
    await text('Rs.650')
    await u.click(screen.getByRole('button', { name: '+' }))
    await text('Rs.1,100') // 2 x 550 = 1,100 -> free delivery
  })

  it('checks out and creates a Pending QR payment', async () => {
    const u = user()
    visit('/cart')
    await text('Banking Basics')
    await u.click(screen.getByRole('button', { name: /proceed to checkout/i }))
    await text('Delivery information')
    // the form is pre-filled from the logged-in customer's profile
    expect(screen.getByLabelText(/Receiver's full name/i).value).toBe(CUSTOMER.name)
    expect(screen.getByLabelText(/Phone number/i).value).toBe(CUSTOMER.phone)
    await u.type(screen.getByLabelText(/Delivery address/i), 'Baneshwor 10')
    await u.type(screen.getByLabelText(/^City/i), 'Kathmandu')
    await u.click(screen.getByRole('button', { name: /place order/i }))

    await text('QR Payment')
    await waitFor(() => expect(window.location.search).toMatch(/order=FL-\d{8}-[A-Z0-9]{5}/))
    orderId = new URLSearchParams(window.location.search).get('order')
    paymentRef = (await text(/^PAY-\d{8}-[A-Z0-9]{8}$/)).textContent
    expect(screen.getByAltText(/payment details QR code/i).getAttribute('src')).toMatch(/^data:image\/png/)
    await text(/Rs\.1,100/)
  })

  it('submitting a transaction ID keeps the payment Pending (never Paid)', async () => {
    const u = user()
    visit(`/payment?order=${orderId}`)
    await u.type(await screen.findByLabelText('Transaction ID'), 'BANK-E2E-0001')
    await u.click(screen.getByRole('button', { name: /send payment details/i }))
    await text(/BANK-E2E-0001/)
    await text(/The store is checking its account/i)
    expect(screen.queryByText(/Payment verified on/i)).toBeNull()
  })

  it('lists the order, tracks it, and shows an unverified receipt honestly', async () => {
    visit('/orders')
    await text(orderId)
    await text(/Awaiting verification/i)

    visit(`/order-tracking?order=${orderId}`)
    await text(/Your order will be shipped after the store verifies your payment/i)

    visit(`/receipt?order=${orderId}`)
    await text(/Payment has not been verified yet/i)
    await text('Banking Basics')
  })

  it('customer cannot open admin pages', async () => {
    visit('/admin/dashboard')
    await waitFor(() => expect(window.location.pathname).toBe('/admin/login'), { timeout: 8000 })
  })

  it('admin: wrong password is rejected by the server, correct login opens the dashboard', async () => {
    clearSession()
    const u = user()
    visit('/admin/login')
    await u.type(await screen.findByPlaceholderText(/email/i), ADMIN.email)
    await u.type(screen.getByPlaceholderText(/password/i), 'admin123')
    await u.click(screen.getByRole('button', { name: /login/i }))
    await text(/Invalid email or password/i)

    cleanup()
    visit('/admin/login')
    await u.type(await screen.findByPlaceholderText(/email/i), ADMIN.email)
    await u.type(screen.getByPlaceholderText(/password/i), ADMIN.password)
    await u.click(screen.getByRole('button', { name: /login/i }))
    await text('Total Customers', {}, { timeout: 8000 })
    await waitFor(() => expect(window.location.pathname).toBe('/admin/dashboard'))
    await text(/1 payment is waiting for verification/i)
  })

  it('admin dashboard shows ZERO revenue while the payment is unverified', async () => {
    visit('/admin/dashboard')
    await text('Total Revenue')
    const card = screen.getByText('Total Revenue').closest('div')
    await waitFor(() => expect(card.parentElement.textContent).toMatch(/Rs\.0/))
  })

  it('admin cannot ship before payment, then verifies the payment with the right amount', async () => {
    const u = user()
    visit('/admin/orders')
    await text(orderId)
    await u.click(screen.getByRole('button', { name: /view \/ update/i }))
    await text(/Verify the payment first/i)
    await u.click(screen.getByRole('button', { name: /close/i }))

    visit('/admin/payments')
    await text(paymentRef)
    await text(/Txn: BANK-E2E-0001/)
    await u.click(screen.getByRole('button', { name: /verify/i }))
    await text('Verify payment')
    // wrong amount is refused by the server
    await u.type(screen.getByLabelText(/Amount you received/i), '500')
    await u.click(screen.getByRole('button', { name: /confirm payment received/i }))
    await text(/does not match the amount due/i)
    // right amount
    await u.clear(screen.getByLabelText(/Amount you received/i))
    await u.type(screen.getByLabelText(/Amount you received/i), '1100')
    await u.click(screen.getByRole('button', { name: /confirm payment received/i }))
    await text(/verified\. The receipt is now available/i)
  })

  it('admin updates delivery status through the order dialog', async () => {
    const u = user()
    visit('/admin/orders')
    await text(orderId)
    await u.click(screen.getByRole('button', { name: /view \/ update/i }))
    await text('Update delivery status')
    await u.selectOptions(await screen.findByLabelText('New status'), 'Shipped')
    await u.type(screen.getByLabelText(/Note/i), 'Handed to courier')
    await u.click(screen.getByRole('button', { name: /update status/i }))
    await text(/marked as Shipped/i)
  })

  it('customer now sees PAID receipt and Shipped tracking with real data', async () => {
    clearSession()
    const u = user()
    visit('/login')
    await u.type(await screen.findByPlaceholderText('Enter your email'), CUSTOMER.email)
    await u.type(screen.getByPlaceholderText('Enter your password'), CUSTOMER.password)
    await u.click(screen.getByRole('button', { name: /^login$/i }))
    await text(/Login successful/i)
    await waitFor(() => expect(window.location.pathname).toBe('/'), { timeout: 5000 })

    visit(`/receipt?order=${orderId}`)
    await text('PAID')
    await text(/RCT-\d{8}-[A-Z0-9]{5}/)
    await text('Banking Basics')
    await text(/BANK-E2E-0001/)

    visit(`/order-tracking?order=${orderId}`)
    await text('Handed to courier')
    expect(screen.queryByText(/will be shipped after the store verifies/i)).toBeNull()

    // footer-style links without an order id still work
    visit('/receipt')
    await text('PAID')
  })

  it('customer submits a complaint and the admin replies', async () => {
    const u = user()
    visit('/grievances')
    await u.type(await screen.findByLabelText('Subject'), 'Late parcel')
    await u.type(screen.getByLabelText('Message'), 'My parcel has not arrived on time.')
    await u.click(screen.getByRole('button', { name: /submit complaint/i }))
    await text(/Your complaint has been submitted/i)
    await text(/GRV-\d{8}-[A-Z0-9]{5}/, {}, { timeout: 8000 })

    clearSession()
    visit('/admin/login')
    await u.type(await screen.findByPlaceholderText(/email/i), ADMIN.email)
    await u.type(screen.getByPlaceholderText(/password/i), ADMIN.password)
    await u.click(screen.getByRole('button', { name: /login/i }))
    await waitFor(() => expect(window.location.pathname).toBe('/admin/dashboard'), { timeout: 8000 })

    visit('/admin/grievances')
    await text('Late parcel')
    await u.click(screen.getByRole('button', { name: /open/i }))
    await u.selectOptions(await screen.findByLabelText('Status'), 'Resolved')
    await u.type(screen.getByLabelText(/Response to the customer/i), 'Delivered today, sorry for the delay.')
    await u.click(screen.getByRole('button', { name: /^save$/i }))
    await text(/updated\./i)
  })

  it('admin manages books: add, edit price/stock, delete', async () => {
    const u = user()
    visit('/admin/books')
    await text('Banking Basics')
    await u.click(screen.getByRole('button', { name: /add book/i }))
    await u.type(await screen.findByLabelText('Book name'), 'E2E Test Book')
    await u.type(screen.getByLabelText('Author'), 'Test Author')
    await u.type(screen.getByLabelText('Genre'), 'Testing')
    await u.type(screen.getByLabelText(/Price/), '999')
    await u.type(screen.getByLabelText(/Available stock/), '3')
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^add book$/i }))
    await text(/"E2E Test Book" was added/i)

    const row = (await screen.findByText('E2E Test Book')).closest('tr')
    expect(row.textContent).toMatch(/BOOK009/)
    await u.click(within(row).getByRole('button', { name: /edit/i }))
    const price = await screen.findByLabelText(/Price/)
    await u.clear(price)
    await u.type(price, '1200')
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: /save changes/i }))
    await text(/was updated/i)
    await waitFor(() => expect(screen.getByText('E2E Test Book').closest('tr').textContent).toMatch(/Rs\.1,200/))

    await u.click(within(screen.getByText('E2E Test Book').closest('tr')).getByRole('button', { name: /delete/i }))
    await text(/was deleted/i)
    await waitFor(() => expect(screen.queryByText('E2E Test Book')).toBeNull())
  })

  it('admin dashboard, customers and reports show real figures', async () => {
    const u = user()
    visit('/admin/dashboard')
    await text('Total Customers')
    await waitFor(() => expect(screen.getByText('Total Revenue').closest('div').parentElement.textContent).toMatch(/Rs\.1,100/))
    await text('Asha Rai') // recent orders list shows the customer

    visit('/admin/customers')
    await text(CUSTOMER.email)
    expect(screen.queryByText(/password/i)).toBeNull()

    visit('/admin/reports')
    await text('Detailed Reports')
    await text('Revenue by day')
    for (const tab of ['Payments', 'Customers', 'Inventory', 'Grievances']) {
      await u.click(screen.getByRole('button', { name: tab }))
      await waitFor(() => expect(screen.getByRole('button', { name: tab }).className).toMatch(/active/))
    }
    await text(/Late parcel/)
  })

  it('logout revokes the token on the server', async () => {
    const u = user()
    visit('/admin/dashboard')
    await text('Total Customers')
    const token = sessionStorage.getItem('finlitToken')
    await u.click(screen.getByRole('button', { name: /logout/i }))
    await waitFor(() => expect(sessionStorage.getItem('finlitToken')).toBeNull())
    await new Promise((r) => setTimeout(r, 500))
    const res = await fetch(`http://localhost:${PORT}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
    expect(res.status).toBe(401)
  })
})
