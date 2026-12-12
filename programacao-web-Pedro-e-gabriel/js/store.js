import { validateAuthor, validateBook, validateReading, createApiError } from "./validation.js";

async function apiFetch(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });

  if (response.status === 204) return null;

  let body = null;
  const text = await response.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { status: response.status, message: text, errors: [] };
    }
  }

  if (!response.ok) {
    throw createApiError(
      body?.status || response.status,
      body?.message || `Request failed with status ${response.status}`,
      body?.errors || []
    );
  }

  return body;
}

export async function initStore() {
  // Backend seeds database automatically on startup
}

export async function resetData() {
  await apiFetch("/api/reset", { method: "POST" });
}

export async function getCountries() {
  return apiFetch("/api/countries");
}

export async function getThemes() {
  return apiFetch("/api/themes");
}

export async function createTheme(name) {
  const cleanName = (name || "").trim();
  if (!cleanName) {
    throw createApiError(400, "Validation failed", [{ field: "themeIds", message: "Theme name cannot be empty." }]);
  }
  return apiFetch("/api/themes", {
    method: "POST",
    body: JSON.stringify({ name: cleanName })
  });
}

export async function getAuthors() {
  return apiFetch("/api/authors");
}

export async function saveAuthor(authorData) {
  const existingAuthors = await getAuthors();
  const payload = {
    id: authorData.id ? Number(authorData.id) : null,
    name: authorData.name.trim(),
    countryId: authorData.countryId ? Number(authorData.countryId) : null,
    birthDate: authorData.birthDate || null,
    deathDate: authorData.deathDate || null
  };
  validateAuthor(payload, existingAuthors);

  if (payload.id) {
    return apiFetch(`/api/authors/${payload.id}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  }
  return apiFetch("/api/authors", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function deleteAuthor(id) {
  await apiFetch(`/api/authors/${id}`, { method: "DELETE" });
}

export async function getBooks() {
  return apiFetch("/api/books");
}

export async function saveBook(bookData, initialReadingData = null) {
  const payload = {
    id: bookData.id ? Number(bookData.id) : null,
    title: bookData.title.trim(),
    authorIds: (bookData.authorIds || []).map(Number),
    publicationYear: bookData.publicationYear !== "" && bookData.publicationYear !== null ? Number(bookData.publicationYear) : null,
    form: bookData.form || null,
    mode: bookData.mode || null,
    content: bookData.content || null,
    themeIds: [...new Set((bookData.themeIds || []).map(Number))]
  };
  validateBook(payload);

  let readingPayload = null;
  if (!payload.id && initialReadingData) {
    readingPayload = normalizeReading(initialReadingData, 0);
    validateReading(readingPayload, payload);
  }

  let savedBook;
  if (payload.id) {
    savedBook = await apiFetch(`/api/books/${payload.id}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  } else {
    savedBook = await apiFetch("/api/books", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (readingPayload) {
      readingPayload.bookId = savedBook.id;
      await apiFetch(`/api/books/${savedBook.id}/readings`, {
        method: "POST",
        body: JSON.stringify(readingPayload)
      });
    }
  }
  return savedBook;
}

export async function deleteBook(id) {
  await apiFetch(`/api/books/${id}`, { method: "DELETE" });
}

export async function getReadings() {
  return apiFetch("/api/readings");
}

function normalizeReading(data, bookId) {
  return {
    id: data.id ? Number(data.id) : null,
    bookId: Number(bookId),
    status: data.status,
    yearRead: data.yearRead !== "" && data.yearRead !== null && data.yearRead !== undefined ? Number(data.yearRead) : null,
    grade: data.grade !== "" && data.grade !== null && data.grade !== undefined ? Number(data.grade) : null,
    recommendedBy: data.recommendedBy ? data.recommendedBy.trim() : null,
    priority: data.priority || null,
    notes: data.notes ? data.notes.trim() : null
  };
}

export async function saveReading(readingData) {
  const books = await getBooks();
  const payload = normalizeReading(readingData, readingData.bookId);
  const book = books.find((item) => item.id === payload.bookId);
  validateReading(payload, book);

  if (payload.id) {
    return apiFetch(`/api/readings/${payload.id}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  }
  return apiFetch(`/api/books/${payload.bookId}/readings`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function deleteReading(id) {
  await apiFetch(`/api/readings/${id}`, { method: "DELETE" });
}