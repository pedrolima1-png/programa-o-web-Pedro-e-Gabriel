export const FORMS = [
  "Novel", "Novella", "Short Story", "Short Story Collection",
  "Play", "Essay", "Treatise", "Diary", "Graphic Novel"
];

export const MODES = ["Prose", "Drama", "Poetry", "Sequential Art"];
export const CONTENTS = ["Fiction", "Non-fiction"];
export const STATUSES = ["Want to read", "Reading", "Paused", "Read", "Abandoned"];
export const PRIORITIES = ["Low", "Medium", "High"];

export function createApiError(status, message, errors = []) {
  return { status, message, errors };
}

export function validateAuthor(author, existingAuthors) {
  const errors = [];
  const name = (author.name || "").trim();

  if (!name) {
    errors.push({ field: "name", message: "Author name is required." });
  } else {
    const duplicate = existingAuthors.some(
      (item) => item.id !== author.id &&
        (item.name || "").trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      errors.push({ field: "name", message: "An author with this name already exists." });
    }
  }

  const today = new Date().toISOString().split("T")[0];
  if (author.birthDate && author.birthDate > today) {
    errors.push({ field: "birthDate", message: "Birth date cannot be in the future." });
  }
  if (author.deathDate) {
    if (author.deathDate > today) {
      errors.push({ field: "deathDate", message: "Death date cannot be in the future." });
    }
    if (author.birthDate && author.deathDate <= author.birthDate) {
      errors.push({ field: "deathDate", message: "Death date must be after birth date." });
    }
  }

  if (errors.length) throw createApiError(400, "Validation failed", errors);
}

export function validateBook(book) {
  const errors = [];
  const currentYear = new Date().getFullYear();

  if (!book.title || !book.title.trim()) {
    errors.push({ field: "title", message: "Book title is required." });
  }

  if (book.publicationYear !== null && book.publicationYear !== undefined) {
    if (!Number.isInteger(book.publicationYear)) {
      errors.push({ field: "publicationYear", message: "Publication year must be an integer." });
    } else if (book.publicationYear === 0) {
      errors.push({
        field: "publicationYear",
        message: "Year 0 does not exist (use -1 for 1 BC or 1 for AD 1)."
      });
    } else if (book.publicationYear > currentYear) {
      errors.push({ field: "publicationYear", message: "Publication year cannot be in the future." });
    }
  }

  if (book.form && !FORMS.includes(book.form)) {
    errors.push({ field: "form", message: "Invalid form value." });
  }
  if (book.mode && !MODES.includes(book.mode)) {
    errors.push({ field: "mode", message: "Invalid mode value." });
  }
  if (book.content && !CONTENTS.includes(book.content)) {
    errors.push({ field: "content", message: "Invalid content value." });
  }

  if (errors.length) throw createApiError(400, "Validation failed", errors);
}

export function validateReading(reading, book) {
  const errors = [];
  const currentYear = new Date().getFullYear();

  if (!book) {
    errors.push({ field: "bookId", message: "A valid book must be selected." });
  }
  if (!STATUSES.includes(reading.status)) {
    errors.push({ field: "status", message: "Invalid status." });
  }

  const allowsYear = reading.status === "Read" || reading.status === "Abandoned";
  if (reading.status === "Read" && (reading.yearRead === null || reading.yearRead === undefined)) {
    errors.push({ field: "yearRead", message: "Year read is required when status is Read." });
  } else if (!allowsYear && reading.yearRead !== null && reading.yearRead !== undefined) {
    errors.push({ field: "yearRead", message: "Year read is only allowed when status is Read or Abandoned." });
  } else if (reading.yearRead !== null && reading.yearRead !== undefined) {
    if (!Number.isInteger(reading.yearRead)) {
      errors.push({ field: "yearRead", message: "Year read must be an integer." });
    } else if (reading.yearRead > currentYear) {
      errors.push({ field: "yearRead", message: "Year read cannot be in the future." });
    } else if (book?.publicationYear !== null && book?.publicationYear !== undefined &&
      reading.yearRead < book.publicationYear) {
      errors.push({
        field: "yearRead",
        message: `Year read cannot be earlier than the book's publication year (${book.publicationYear}).`
      });
    }
  }

  const allowsGrade = reading.status === "Read" || reading.status === "Abandoned";
  if (reading.grade !== null && reading.grade !== undefined) {
    if (!allowsGrade) {
      errors.push({ field: "grade", message: "Grade is only allowed when status is Read or Abandoned." });
    } else if (
      typeof reading.grade !== "number" ||
      Number.isNaN(reading.grade) ||
      reading.grade < 0 ||
      reading.grade > 10 ||
      Math.round(reading.grade * 10) % 5 !== 0
    ) {
      errors.push({ field: "grade", message: "Grade must be between 0.0 and 10.0 in steps of 0.5." });
    }
  }

  if (reading.priority !== null && reading.priority !== undefined) {
    if (reading.status !== "Want to read") {
      errors.push({ field: "priority", message: "Priority is only allowed when status is Want to read." });
    } else if (!PRIORITIES.includes(reading.priority)) {
      errors.push({ field: "priority", message: "Invalid priority value." });
    }
  }

  if (errors.length) throw createApiError(400, "Validation failed", errors);
}
