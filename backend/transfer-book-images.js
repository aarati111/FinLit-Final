
'use strict';

const API = 'http://localhost:5000/api';

async function main() {
  // Read existing admin book data from the same browser.
  const books = JSON.parse(
    localStorage.getItem('finlitBooks') || '[]'
  );

  console.log(`Found ${books.length} books.`);

  const email = prompt('Enter your admin email:');
  const password = prompt('Enter your admin password:');

  // Login as admin.
  const loginResponse = await fetch(`${API}/auth/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  const loginData = await loginResponse.json();

  if (!loginResponse.ok) {
    throw new Error(loginData.message || 'Admin login failed.');
  }

  const token = loginData.token;

  // Transfer only the images; preserve all other database fields.
  for (const book of books) {
    if (!book.image) {
      console.log(`Skipped ${book.id}: no image.`);
      continue;
    }

    const response = await fetch(
      `${API}/books/${encodeURIComponent(book.id)}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: book.name,
          author: book.author,
          genre: book.genre,
          price: book.price,
          stock: book.stock,
          pages: book.pages || null,
          language: book.language || 'English',
          publicationYear: book.publicationYear || null,
          description: book.description || '',
          image: book.image
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error(`Failed ${book.id}:`, result);
    } else {
      console.log(`Transferred image: ${book.id}`);
    }
  }

  console.log('Image transfer finished.');
}
