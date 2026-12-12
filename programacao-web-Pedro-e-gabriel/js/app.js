import * as store from "./store.js";
import { FORMS, MODES, CONTENTS, STATUSES, PRIORITIES } from "./validation.js";
import { TEXTS } from "./i18n.js";

let cache = { countries: [], authors: [], themes: [], books: [], readings: [] };
let sortState = { column: "yearRead", direction: "desc" };
let previousReadingStatus = "Want to read";
let previousInitStatus = "Want to read";

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await store.initStore();
    populateStaticSelects();
    bindEvents();
    await refreshAll();
  } catch (error) {
    showAlert(error.message || "Initialization failed.", "error");
  }
});

async function refreshAll() {
  const [countries, authors, themes, books, readings] = await Promise.all([
    store.getCountries(),
    store.getAuthors(),
    store.getThemes(),
    store.getBooks(),
    store.getReadings()
  ]);
  cache = { countries, authors, themes, books, readings };
  renderReadings();
  renderBooks();
  renderAuthors();
}

function populateStaticSelects() {
  fillSelect("book-form", FORMS, TEXTS.selectForm);
  fillSelect("book-mode", MODES, TEXTS.selectMode);
  fillSelect("book-content", CONTENTS, TEXTS.selectContent);
  fillSelect("init-reading-status", STATUSES, null);
  fillSelect("init-reading-priority", PRIORITIES, TEXTS.selectNone);
  fillSelect("reading-status", STATUSES, null);
  fillSelect("reading-priority", PRIORITIES, TEXTS.selectNone);
}

function fillSelect(id, options, placeholder) {
  const select = document.getElementById(id);
  select.innerHTML = "";
  if (placeholder !== null) select.add(new Option(placeholder, ""));
  options.forEach((value) => select.add(new Option(value, value)));
}

function bindEvents() {
  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-btn").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      document.querySelectorAll(".view-section").forEach((section) => section.classList.add("hidden"));
      document.getElementById(`view-${button.dataset.view}`).classList.remove("hidden");
    });
  });

  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => document.getElementById(button.dataset.close).close());
  });

  document.getElementById("btn-reset-data").addEventListener("click", async () => {
    if (confirm(TEXTS.confirmReset)) {
      try {
        await store.resetData();
        await refreshAll();
        showAlert(TEXTS.alertDataRestored, "success");
      } catch (error) {
        showAlert(error.message, "error");
      }
    }
  });

  document.querySelectorAll("th.sortable").forEach((header) => {
    header.addEventListener("click", () => {
      const column = header.dataset.sort;
      if (sortState.column === column) {
        sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
      } else {
        sortState = { column, direction: column === "yearRead" || column === "grade" ? "desc" : "asc" };
      }
      renderReadings();
    });
  });

  document.getElementById("btn-new-author").addEventListener("click", () => openAuthorModal());
  document.getElementById("form-author").addEventListener("submit", saveAuthor);

  document.getElementById("btn-new-book").addEventListener("click", () => openBookModal());
  document.getElementById("form-book").addEventListener("submit", saveBook);
  document.getElementById("btn-add-theme").addEventListener("click", addTheme);
  document.getElementById("include-first-reading").addEventListener("change", (event) => {
    document.getElementById("first-reading-fields").classList.toggle("hidden", !event.target.checked);
  });

  document.getElementById("btn-new-reading").addEventListener("click", () => openReadingModal());
  document.getElementById("form-reading").addEventListener("submit", saveReading);

  document.getElementById("reading-status").addEventListener("change", (event) => {
    handleStatusChange(event.target, "reading");
  });

  document.getElementById("init-reading-status").addEventListener("change", (event) => {
    handleStatusChange(event.target, "init-reading");
  });

  document.getElementById("btn-details-add-reading").addEventListener("click", () => {
    const details = document.getElementById("modal-book-details");
    if (details.open) details.close();
    openReadingModal(null, Number(details.dataset.bookId));
  });
}

function showAlert(message, type = "success") {
  const alert = document.getElementById("global-alert");
  alert.textContent = message;
  alert.className = `alert alert-${type}`;
  setTimeout(() => alert.classList.add("hidden"), 5000);
}

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function clearErrors(prefix) {
  document.querySelectorAll(`[id^="err-${prefix}-"]`).forEach((element) => {
    element.textContent = "";
  });
}

function displayErrors(error, defaultPrefix) {
  clearErrors(defaultPrefix);
  if (!error.errors || !error.errors.length) {
    showAlert(error.message || "Operation failed.", "error");
    return;
  }
  error.errors.forEach((item) => {
    const target =
      document.getElementById(`err-${defaultPrefix}-${item.field}`) ||
      document.getElementById(`err-book-${item.field}`) ||
      document.getElementById(`err-init-${item.field}`);
    if (target) {
      target.textContent = item.message;
    } else {
      showAlert(item.message, "error");
    }
  });
}

function getBook(id) {
  return cache.books.find((book) => book.id === id);
}

function getAuthorNames(ids = []) {
  return ids.map((id) => cache.authors.find((author) => author.id === id)?.name).filter(Boolean).join(", ") || "-";
}

function getThemeNames(ids = []) {
  return ids.map((id) => cache.themes.find((theme) => theme.id === id)?.name).filter(Boolean).join(", ") || "-";
}

function formatYear(year) {
  return year === null || year === undefined ? "-" : (year < 0 ? `${Math.abs(year)} BC` : String(year));
}

function isMissingSortValue(value) {
  return value === null || value === undefined || value === "" || value === "-";
}

function renderReadings() {
  const tbody = document.getElementById("tbody-readings");
  tbody.innerHTML = "";

  const readings = [...cache.readings].sort((a, b) => {
    let aValue = a[sortState.column];
    let bValue = b[sortState.column];

    if (sortState.column === "title") {
      aValue = getBook(a.bookId)?.title || null;
      bValue = getBook(b.bookId)?.title || null;
    } else if (sortState.column === "authors") {
      const aNames = getAuthorNames(getBook(a.bookId)?.authorIds);
      const bNames = getAuthorNames(getBook(b.bookId)?.authorIds);
      aValue = aNames === "-" ? null : aNames;
      bValue = bNames === "-" ? null : bNames;
    }

    const aMissing = isMissingSortValue(aValue);
    const bMissing = isMissingSortValue(bValue);

    if (aMissing && bMissing) return a.id - b.id;
    if (aMissing) return 1;
    if (bMissing) return -1;

    const comparison = typeof aValue === "number"
      ? aValue - bValue
      : String(aValue).localeCompare(String(bValue));

    if (comparison !== 0) {
      return sortState.direction === "asc" ? comparison : -comparison;
    }

    return a.id - b.id;
  });

  readings.forEach((reading) => {
    const book = getBook(reading.bookId);
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${escapeHtml(book?.title || "-")}</strong></td>
      <td>${escapeHtml(getAuthorNames(book?.authorIds))}</td>
      <td><span class="badge badge-${reading.status.toLowerCase().replaceAll(" ", "-")}">${escapeHtml(reading.status)}</span></td>
      <td>${reading.yearRead ?? "-"}</td>
      <td>${reading.grade ?? "-"}</td>
      <td class="actions-cell">
        <button type="button" class="btn btn-sm btn-secondary edit-reading">${TEXTS.btnEdit}</button>
        <button type="button" class="btn btn-sm btn-danger delete-reading">${TEXTS.btnDelete}</button>
      </td>`;
    row.querySelector(".edit-reading").addEventListener("click", () => openReadingModal(reading));
    row.querySelector(".delete-reading").addEventListener("click", async () => {
      if (confirm(TEXTS.confirmDeleteReading)) {
        try {
          await store.deleteReading(reading.id);
          await refreshAll();
        } catch (error) {
          showAlert(error.message, "error");
        }
      }
    });
    tbody.appendChild(row);
  });
}

function renderAuthors() {
  const tbody = document.getElementById("tbody-authors");
  tbody.innerHTML = "";
  [...cache.authors].sort((a, b) => a.name.localeCompare(b.name)).forEach((author) => {
    const country = cache.countries.find((item) => item.id === author.countryId);
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${escapeHtml(author.name)}</strong></td>
      <td>${escapeHtml(country?.name || "-")}</td>
      <td>${author.birthDate || "-"}</td>
      <td>${author.deathDate || "-"}</td>
      <td class="actions-cell">
        <button type="button" class="btn btn-sm btn-secondary edit-author">${TEXTS.btnEdit}</button>
        <button type="button" class="btn btn-sm btn-danger delete-author">${TEXTS.btnDelete}</button>
      </td>`;
    row.querySelector(".edit-author").addEventListener("click", () => openAuthorModal(author));
    row.querySelector(".delete-author").addEventListener("click", async () => {
      if (!confirm(TEXTS.confirmDeleteAuthor(author.name))) return;
      try {
        await store.deleteAuthor(author.id);
        await refreshAll();
        showAlert(TEXTS.alertAuthorDeleted, "success");
      } catch (error) {
        showAlert(error.message, "error");
      }
    });
    tbody.appendChild(row);
  });
}

function openAuthorModal(author = null) {
  clearErrors("author");
  const select = document.getElementById("author-country");
  select.innerHTML = `<option value="">${TEXTS.selectUnknownCountry}</option>`;
  [...cache.countries].sort((a, b) => a.name.localeCompare(b.name)).forEach((country) => {
    select.add(new Option(country.name, country.id));
  });
  document.getElementById("modal-author-title").textContent = author ? TEXTS.modalEditAuthor : TEXTS.modalAddAuthor;
  document.getElementById("author-id").value = author?.id || "";
  document.getElementById("author-name").value = author?.name || "";
  select.value = author?.countryId || "";
  document.getElementById("author-birth").value = author?.birthDate || "";
  document.getElementById("author-death").value = author?.deathDate || "";
  document.getElementById("modal-author").showModal();
}

async function saveAuthor(event) {
  event.preventDefault();
  clearErrors("author");
  const data = {
    id: document.getElementById("author-id").value || null,
    name: document.getElementById("author-name").value,
    countryId: document.getElementById("author-country").value || null,
    birthDate: document.getElementById("author-birth").value || null,
    deathDate: document.getElementById("author-death").value || null
  };
  try {
    await store.saveAuthor(data);
    document.getElementById("modal-author").close();
    await refreshAll();
    showAlert(TEXTS.alertAuthorSaved, "success");
  } catch (error) {
    displayErrors(error, "author");
  }
}

function renderBooks() {
  const tbody = document.getElementById("tbody-books");
  tbody.innerHTML = "";
  [...cache.books].sort((a, b) => a.title.localeCompare(b.title)).forEach((book) => {
    const classification = [book.form, book.mode, book.content].filter(Boolean).join(" · ") || "-";
    const count = cache.readings.filter((reading) => reading.bookId === book.id).length;
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${escapeHtml(book.title)}</strong></td>
      <td>${escapeHtml(getAuthorNames(book.authorIds))}</td>
      <td>${formatYear(book.publicationYear)}</td>
      <td>${escapeHtml(classification)}</td>
      <td>${escapeHtml(getThemeNames(book.themeIds))}</td>
      <td>${count}</td>
      <td class="actions-cell">
        <button type="button" class="btn btn-sm btn-primary view-book">${TEXTS.btnView}</button>
        <button type="button" class="btn btn-sm btn-secondary edit-book">${TEXTS.btnEdit}</button>
        <button type="button" class="btn btn-sm btn-danger delete-book">${TEXTS.btnDelete}</button>
      </td>`;
    row.querySelector(".view-book").addEventListener("click", () => openBookDetails(book.id));
    row.querySelector(".edit-book").addEventListener("click", () => openBookModal(book));
    row.querySelector(".delete-book").addEventListener("click", async () => {
      if (confirm(TEXTS.confirmDeleteBook(book.title, count))) {
        try {
          await store.deleteBook(book.id);
          await refreshAll();
          showAlert(TEXTS.alertBookDeleted, "success");
        } catch (error) {
          showAlert(error.message, "error");
        }
      }
    });
    tbody.appendChild(row);
  });
}

function populateBookSelects(authorIds = [], themeIds = []) {
  const authors = document.getElementById("book-authors");
  authors.innerHTML = "";
  [...cache.authors].sort((a, b) => a.name.localeCompare(b.name)).forEach((author) => {
    const option = new Option(author.name, author.id);
    option.selected = authorIds.includes(author.id);
    authors.add(option);
  });

  const themes = document.getElementById("book-themes");
  themes.innerHTML = "";
  [...cache.themes].sort((a, b) => a.name.localeCompare(b.name)).forEach((theme) => {
    const option = new Option(theme.name, theme.id);
    option.selected = themeIds.includes(theme.id);
    themes.add(option);
  });
}

function openBookModal(book = null) {
  clearErrors("book");
  clearErrors("init");
  document.getElementById("modal-book-title").textContent = book ? TEXTS.modalEditBook : TEXTS.modalAddBook;
  document.getElementById("book-id").value = book?.id || "";
  document.getElementById("book-title").value = book?.title || "";
  document.getElementById("book-year").value = book?.publicationYear ?? "";
  document.getElementById("book-form").value = book?.form || "";
  document.getElementById("book-mode").value = book?.mode || "";
  document.getElementById("book-content").value = book?.content || "";
  populateBookSelects(book?.authorIds || [], book?.themeIds || []);

  const section = document.getElementById("first-reading-section");
  section.classList.toggle("hidden", Boolean(book));
  if (!book) {
    document.getElementById("include-first-reading").checked = true;
    document.getElementById("first-reading-fields").classList.remove("hidden");
    document.getElementById("init-reading-status").value = "Want to read";
    document.getElementById("init-reading-year").value = "";
    document.getElementById("init-reading-grade").value = "";
    document.getElementById("init-reading-priority").value = "";
    document.getElementById("init-reading-rec").value = "";
    document.getElementById("init-reading-notes").value = "";
    previousInitStatus = "Want to read";
    applyReadingRules("Want to read", "init-reading", false);
  }
  document.getElementById("modal-book").showModal();
}

async function addTheme() {
  const input = document.getElementById("new-theme-name");
  try {
    const theme = await store.createTheme(input.value);
    await refreshAll();
    populateBookSelects(
      [...document.getElementById("book-authors").selectedOptions].map((option) => Number(option.value)),
      [...document.getElementById("book-themes").selectedOptions].map((option) => Number(option.value)).concat(theme.id)
    );
    input.value = "";
  } catch (error) {
    showAlert(error.message, "error");
  }
}

async function saveBook(event) {
  event.preventDefault();
  clearErrors("book");
  clearErrors("init");
  const data = {
    id: document.getElementById("book-id").value || null,
    title: document.getElementById("book-title").value,
    authorIds: [...document.getElementById("book-authors").selectedOptions].map((option) => option.value),
    publicationYear: document.getElementById("book-year").value,
    form: document.getElementById("book-form").value,
    mode: document.getElementById("book-mode").value,
    content: document.getElementById("book-content").value,
    themeIds: [...document.getElementById("book-themes").selectedOptions].map((option) => option.value)
  };
  let initial = null;
  if (!data.id && document.getElementById("include-first-reading").checked) {
    initial = getInitialReadingData();
  }
  try {
    await store.saveBook(data, initial);
    document.getElementById("modal-book").close();
    await refreshAll();
    showAlert(TEXTS.alertBookSaved, "success");
  } catch (error) {
    displayErrors(error, "book");
  }
}

function getInitialReadingData() {
  return {
    status: document.getElementById("init-reading-status").value,
    yearRead: document.getElementById("init-reading-year").value,
    grade: document.getElementById("init-reading-grade").value,
    priority: document.getElementById("init-reading-priority").value || null,
    recommendedBy: document.getElementById("init-reading-rec").value,
    notes: document.getElementById("init-reading-notes").value
  };
}

function openReadingModal(reading = null, bookId = null) {
  clearErrors("reading");
  const select = document.getElementById("reading-book");
  select.innerHTML = `<option value="">${TEXTS.selectBook}</option>`;
  [...cache.books].sort((a, b) => a.title.localeCompare(b.title)).forEach((book) => {
    select.add(new Option(book.title, book.id));
  });
  document.getElementById("modal-reading-title").textContent = reading ? TEXTS.modalEditReading : TEXTS.modalAddReading;
  document.getElementById("reading-id").value = reading?.id || "";
  select.value = reading?.bookId || bookId || "";
  const status = reading?.status || "Want to read";
  document.getElementById("reading-status").value = status;
  document.getElementById("reading-year").value = reading?.yearRead ?? "";
  document.getElementById("reading-grade").value = reading?.grade ?? "";
  document.getElementById("reading-priority").value = reading?.priority || "";
  document.getElementById("reading-rec").value = reading?.recommendedBy || "";
  document.getElementById("reading-notes").value = reading?.notes || "";
  previousReadingStatus = status;
  applyReadingRules(status, "reading", false);
  document.getElementById("modal-reading").showModal();
}

function handleStatusChange(selectElement, prefix) {
  const newStatus = selectElement.value;
  const prevStatus = prefix === "reading" ? previousReadingStatus : previousInitStatus;
  const ok = applyReadingRules(newStatus, prefix, true);
  if (!ok) {
    selectElement.value = prevStatus;
    return;
  }
  if (prefix === "reading") {
    previousReadingStatus = newStatus;
  } else {
    previousInitStatus = newStatus;
  }
}

function applyReadingRules(status, prefix = "reading", askConfirmation = false) {
  const year = document.getElementById(`${prefix}-year`);
  const grade = document.getElementById(`${prefix}-grade`);
  const priority = document.getElementById(`${prefix}-priority`);

  const allowsYearAndGrade = status === "Read" || status === "Abandoned";
  const hasExistingYearOrGrade = year.value.trim() !== "" || grade.value.trim() !== "";

  if (!allowsYearAndGrade && hasExistingYearOrGrade && askConfirmation) {
    if (!confirm(TEXTS.confirmClearYearGrade)) {
      return false;
    }
  }

  year.disabled = !allowsYearAndGrade;
  grade.disabled = !allowsYearAndGrade;
  priority.disabled = status !== "Want to read";

  if (year.disabled) year.value = "";
  if (grade.disabled) grade.value = "";
  if (priority.disabled) priority.value = "";
  return true;
}

async function saveReading(event) {
  event.preventDefault();
  clearErrors("reading");
  const data = {
    id: document.getElementById("reading-id").value || null,
    bookId: document.getElementById("reading-book").value,
    status: document.getElementById("reading-status").value,
    yearRead: document.getElementById("reading-year").value,
    grade: document.getElementById("reading-grade").value,
    priority: document.getElementById("reading-priority").value || null,
    recommendedBy: document.getElementById("reading-rec").value,
    notes: document.getElementById("reading-notes").value
  };
  try {
    await store.saveReading(data);
    document.getElementById("modal-reading").close();
    await refreshAll();
    showAlert(TEXTS.alertReadingSaved, "success");
  } catch (error) {
    displayErrors(error, "reading");
  }
}

function openBookDetails(bookId) {
  const book = getBook(bookId);
  if (!book) return;
  const modal = document.getElementById("modal-book-details");
  modal.dataset.bookId = bookId;
  document.getElementById("details-book-title").textContent = book.title;
  const readings = cache.readings.filter((reading) => reading.bookId === bookId);
  const body = document.getElementById("details-book-body");
  body.innerHTML = `
    <p><strong>Authors:</strong> ${escapeHtml(getAuthorNames(book.authorIds))}</p>
    <p><strong>Publication year:</strong> ${formatYear(book.publicationYear)}</p>
    <p><strong>Themes:</strong> ${escapeHtml(getThemeNames(book.themeIds))}</p>
    <h4 style="margin-top:1rem">Readings</h4>
    ${readings.length
      ? readings.map((reading) => `<p>${escapeHtml(reading.status)}${reading.yearRead ? ` — ${reading.yearRead}` : ""}${reading.grade !== null ? ` — grade ${reading.grade}` : ""}</p>`).join("")
      : `<p>${TEXTS.noReadingsYet}</p>`}`;
  modal.showModal();
}