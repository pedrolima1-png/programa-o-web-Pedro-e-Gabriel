import { validateAuthor, validateBook, validateReading, createApiError } from "./validation.js";

const STORAGE_KEY = "reading_tracker_data_v1";
const SEED_URL = "data/seed.json";

function nextId(items) {
  return items.length ? Math.max(...items.map((item) => item.id)) + 1 : 1;
}

async function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) return JSON.parse(raw);
  const response = await fetch(SEED_URL);
  if (!response.ok) throw new Error("Failed to load seed.json");
  const seed = await response.json();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export async function initStore() { await loadState(); }
export async function resetData() {
  localStorage.removeItem(STORAGE_KEY);
  await loadState();
}
export async function getCountries() { return [...(await loadState()).countries]; }
export async function getThemes() { return [...(await loadState()).themes]; }

export async function createTheme(name) {
  const state = await loadState();
  const cleanName = (name || "").trim();
  if (!cleanName) throw createApiError(400, "Validation failed", [{ field: "themeIds", message: "Theme name cannot be empty." }]);
  const existing = state.themes.find((theme) => theme.name.toLowerCase() === cleanName.toLowerCase());
  if (existing) throw createApiError(409, `Theme "${cleanName}" already exists.`);
  const theme = { id: nextId(state.themes), name: cleanName };
  state.themes.push(theme);
  saveState(state);
  return theme;
}

export async function getAuthors() { return [...(await loadState()).authors]; }
export async function saveAuthor(authorData) {
  const state = await loadState();
  const payload = {
    id: authorData.id ? Number(authorData.id) : null,
    name: authorData.name.trim(),
    countryId: authorData.countryId ? Number(authorData.countryId) : null,
    birthDate: authorData.birthDate || null,
    deathDate: authorData.deathDate || null
  };
  validateAuthor(payload, state.authors);
  if (payload.id) {
    const index = state.authors.findIndex((author) => author.id === payload.id);
    if (index === -1) throw createApiError(404, "Author not found.");
    state.authors[index] = payload;
  } else {
    payload.id = nextId(state.authors);
    state.authors.push(payload);
  }
  saveState(state);
  return payload;
}
export async function deleteAuthor(id) {
  const state = await loadState();
  const linked = state.books.filter((book) => (book.authorIds || []).includes(id));
  if (linked.length) throw createApiError(409, `Author is linked to ${linked.length} book(s): ${linked.map((book) => book.title).join(", ")}`);
  state.authors = state.authors.filter((author) => author.id !== id);
  saveState(state);
}

export async function getBooks() { return [...(await loadState()).books]; }
export async function saveBook(bookData, initialReadingData = null) {
  const state = await loadState();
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
  if (payload.id) {
    const index = state.books.findIndex((book) => book.id === payload.id);
    if (index === -1) throw createApiError(404, "Book not found.");
    state.books[index] = payload;
  } else {
    payload.id = nextId(state.books);
    state.books.push(payload);
    if (readingPayload) {
      readingPayload.id = nextId(state.readings);
      readingPayload.bookId = payload.id;
      state.readings.push(readingPayload);
    }
  }
  saveState(state);
  return payload;
}
export async function deleteBook(id) {
  const state = await loadState();
  state.books = state.books.filter((book) => book.id !== id);
  state.readings = state.readings.filter((reading) => reading.bookId !== id);
  saveState(state);
}

export async function getReadings() { return [...(await loadState()).readings]; }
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
  const state = await loadState();
  const payload = normalizeReading(readingData, readingData.bookId);
  const book = state.books.find((item) => item.id === payload.bookId);
  validateReading(payload, book);
  if (payload.id) {
    const index = state.readings.findIndex((reading) => reading.id === payload.id);
    if (index === -1) throw createApiError(404, "Reading not found.");
    state.readings[index] = payload;
  } else {
    payload.id = nextId(state.readings);
    state.readings.push(payload);
  }
  saveState(state);
  return payload;
}
export async function deleteReading(id) {
  const state = await loadState();
  state.readings = state.readings.filter((reading) => reading.id !== id);
  saveState(state);
}
