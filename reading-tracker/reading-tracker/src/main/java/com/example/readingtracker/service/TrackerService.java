package com.example.readingtracker.service;

import com.example.readingtracker.dto.*;
import com.example.readingtracker.exception.*;
import com.example.readingtracker.model.*;
import com.example.readingtracker.repository.*;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Year;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TrackerService {

    private static final Set<String> VALID_FORMS = Set.of(
        "Novel", "Novella", "Short Story", "Short Story Collection",
        "Play", "Essay", "Treatise", "Diary", "Graphic Novel"
    );
    private static final Set<String> VALID_MODES = Set.of("Prose", "Drama", "Poetry", "Sequential Art");
    private static final Set<String> VALID_CONTENTS = Set.of("Fiction", "Non-fiction");
    private static final Set<String> VALID_STATUSES = Set.of("Want to read", "Reading", "Paused", "Read", "Abandoned");
    private static final Set<String> VALID_PRIORITIES = Set.of("Low", "Medium", "High");

    private final CountryRepository countryRepository;
    private final ThemeRepository themeRepository;
    private final AuthorRepository authorRepository;
    private final BookRepository bookRepository;
    private final ReadingRepository readingRepository;

    public TrackerService(
        CountryRepository countryRepository,
        ThemeRepository themeRepository,
        AuthorRepository authorRepository,
        BookRepository bookRepository,
        ReadingRepository readingRepository
    ) {
        this.countryRepository = countryRepository;
        this.themeRepository = themeRepository;
        this.authorRepository = authorRepository;
        this.bookRepository = bookRepository;
        this.readingRepository = readingRepository;
    }

    // --- COUNTRIES ---
    public List<CountryDTO> listCountries() {
        return countryRepository.findAll(Sort.by("id")).stream()
            .map(c -> new CountryDTO(c.getId(), c.getName()))
            .toList();
    }

    // --- THEMES ---
    public List<ThemeDTO> listThemes() {
        return themeRepository.findAll(Sort.by("id")).stream()
            .map(t -> new ThemeDTO(t.getId(), t.getName()))
            .toList();
    }

    @Transactional
    public ThemeDTO createTheme(ThemeDTO dto) {
        String name = dto.name() == null ? "" : dto.name().trim();
        if (name.isEmpty()) {
            throw new ValidationException(List.of(new FieldErrorItem("name", "Theme name is required.")));
        }
        if (themeRepository.findByNameIgnoreCase(name).isPresent()) {
            throw new ConflictException("Theme already exists: " + name);
        }
        Theme saved = themeRepository.save(new Theme(name));
        return new ThemeDTO(saved.getId(), saved.getName());
    }

    // --- AUTHORS ---
    public List<AuthorDTO> listAuthors() {
        return authorRepository.findAll(Sort.by("id")).stream().map(this::toAuthorDTO).toList();
    }

    public AuthorDTO getAuthor(Long id) {
        Author author = authorRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Author not found with id: " + id));
        return toAuthorDTO(author);
    }

    @Transactional
    public AuthorDTO createAuthor(AuthorDTO dto) {
        validateAuthor(dto, null);
        Author author = new Author();
        applyAuthorFields(author, dto);
        return toAuthorDTO(authorRepository.save(author));
    }

    @Transactional
    public AuthorDTO updateAuthor(Long id, AuthorDTO dto) {
        Author author = authorRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Author not found with id: " + id));
        validateAuthor(dto, id);
        applyAuthorFields(author, dto);
        return toAuthorDTO(authorRepository.save(author));
    }

    @Transactional
    public void deleteAuthor(Long id) {
        if (!authorRepository.existsById(id)) {
            throw new ResourceNotFoundException("Author not found with id: " + id);
        }
        List<Book> linkedBooks = bookRepository.findByAuthors_Id(id);
        if (!linkedBooks.isEmpty()) {
            String titles = linkedBooks.stream().map(Book::getTitle).collect(Collectors.joining(", "));
            throw new ConflictException("Author is linked to " + linkedBooks.size() + " book(s): " + titles);
        }
        authorRepository.deleteById(id);
    }

    private void validateAuthor(AuthorDTO dto, Long currentId) {
        List<FieldErrorItem> errors = new ArrayList<>();
        String name = dto.name() == null ? "" : dto.name().trim();

        if (name.isEmpty()) {
            errors.add(new FieldErrorItem("name", "Author name is required."));
        } else {
            authorRepository.findByNameIgnoreCase(name).ifPresent(existing -> {
                if (!existing.getId().equals(currentId)) {
                    throw new ConflictException("Author already exists: " + name);
                }
            });
        }

        if (dto.countryId() != null && !countryRepository.existsById(dto.countryId())) {
            errors.add(new FieldErrorItem("countryId", "Selected country does not exist."));
        }

        LocalDate today = LocalDate.now();
        if (dto.birthDate() != null && dto.birthDate().isAfter(today)) {
            errors.add(new FieldErrorItem("birthDate", "Birth date cannot be in the future."));
        }
        if (dto.deathDate() != null) {
            if (dto.deathDate().isAfter(today)) {
                errors.add(new FieldErrorItem("deathDate", "Death date cannot be in the future."));
            }
            if (dto.birthDate() != null && !dto.deathDate().isAfter(dto.birthDate())) {
                errors.add(new FieldErrorItem("deathDate", "Death date must be after birth date."));
            }
        }

        if (!errors.isEmpty()) throw new ValidationException(errors);
    }

    private void applyAuthorFields(Author author, AuthorDTO dto) {
        author.setName(dto.name().trim());
        author.setCountry(dto.countryId() != null ? countryRepository.findById(dto.countryId()).orElse(null) : null);
        author.setBirthDate(dto.birthDate());
        author.setDeathDate(dto.deathDate());
    }

    private AuthorDTO toAuthorDTO(Author author) {
        return new AuthorDTO(
            author.getId(),
            author.getName(),
            author.getCountry() != null ? author.getCountry().getId() : null,
            author.getBirthDate(),
            author.getDeathDate()
        );
    }

    // --- BOOKS ---
    public List<BookDTO> listBooks() {
        return bookRepository.findAll(Sort.by("id")).stream().map(this::toBookDTO).toList();
    }

    public BookDTO getBook(Long id) {
        Book book = bookRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + id));
        return toBookDTO(book);
    }

    @Transactional
    public BookDTO createBook(BookDTO dto) {
        validateBook(dto);
        Book book = new Book();
        applyBookFields(book, dto);
        return toBookDTO(bookRepository.save(book));
    }

    @Transactional
    public BookDTO updateBook(Long id, BookDTO dto) {
        Book book = bookRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + id));
        validateBook(dto);
        applyBookFields(book, dto);
        return toBookDTO(bookRepository.save(book));
    }

    @Transactional
    public void deleteBook(Long id) {
        Book book = bookRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + id));
        bookRepository.delete(book);
    }

    private void validateBook(BookDTO dto) {
        List<FieldErrorItem> errors = new ArrayList<>();
        int currentYear = Year.now().getValue();

        if (dto.title() == null || dto.title().trim().isEmpty()) {
            errors.add(new FieldErrorItem("title", "Book title is required."));
        }
        if (dto.publicationYear() != null) {
            if (dto.publicationYear() == 0) {
                errors.add(new FieldErrorItem("publicationYear", "Year 0 does not exist."));
            } else if (dto.publicationYear() > currentYear) {
                errors.add(new FieldErrorItem("publicationYear", "Publication year cannot be in the future."));
            }
        }
        if (dto.form() != null && !dto.form().isBlank() && !VALID_FORMS.contains(dto.form())) {
            errors.add(new FieldErrorItem("form", "Invalid form value."));
        }
        if (dto.mode() != null && !dto.mode().isBlank() && !VALID_MODES.contains(dto.mode())) {
            errors.add(new FieldErrorItem("mode", "Invalid mode value."));
        }
        if (dto.content() != null && !dto.content().isBlank() && !VALID_CONTENTS.contains(dto.content())) {
            errors.add(new FieldErrorItem("content", "Invalid content value."));
        }
        if (dto.authorIds() != null) {
            for (Long authorId : dto.authorIds()) {
                if (!authorRepository.existsById(authorId)) {
                    errors.add(new FieldErrorItem("authorIds", "Author ID not found: " + authorId));
                    break;
                }
            }
        }
        if (dto.themeIds() != null) {
            for (Long themeId : dto.themeIds()) {
                if (!themeRepository.existsById(themeId)) {
                    errors.add(new FieldErrorItem("themeIds", "Theme ID not found: " + themeId));
                    break;
                }
            }
        }

        if (!errors.isEmpty()) throw new ValidationException(errors);
    }

    private void applyBookFields(Book book, BookDTO dto) {
        book.setTitle(dto.title().trim());
        book.setPublicationYear(dto.publicationYear());
        book.setForm(blankToNull(dto.form()));
        book.setMode(blankToNull(dto.mode()));
        book.setContent(blankToNull(dto.content()));

        List<Author> authors = new ArrayList<>();
        if (dto.authorIds() != null) {
            for (Long authorId : new LinkedHashSet<>(dto.authorIds())) {
                authorRepository.findById(authorId).ifPresent(authors::add);
            }
        }
        book.setAuthors(authors);

        List<Theme> themes = new ArrayList<>();
        if (dto.themeIds() != null) {
            for (Long themeId : new LinkedHashSet<>(dto.themeIds())) {
                themeRepository.findById(themeId).ifPresent(themes::add);
            }
        }
        book.setThemes(themes);
    }

    private BookDTO toBookDTO(Book book) {
        return new BookDTO(
            book.getId(),
            book.getTitle(),
            book.getAuthors().stream().map(Author::getId).toList(),
            book.getPublicationYear(),
            book.getForm(),
            book.getMode(),
            book.getContent(),
            book.getThemes().stream().map(Theme::getId).toList()
        );
    }

    // --- READINGS ---
    public List<ReadingDTO> listAllReadings() {
        return readingRepository.findAll(Sort.by("id")).stream().map(this::toReadingDTO).toList();
    }

    public List<ReadingDTO> listReadingsByBook(Long bookId) {
        if (!bookRepository.existsById(bookId)) {
            throw new ResourceNotFoundException("Book not found with id: " + bookId);
        }
        return readingRepository.findByBook_Id(bookId).stream().map(this::toReadingDTO).toList();
    }

    @Transactional
    public ReadingDTO createReading(Long bookId, ReadingDTO dto) {
        Book book = bookRepository.findById(bookId)
            .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + bookId));
        validateReading(dto, book);
        Reading reading = new Reading();
        reading.setBook(book);
        applyReadingFields(reading, dto);
        return toReadingDTO(readingRepository.save(reading));
    }

    @Transactional
    public ReadingDTO updateReading(Long id, ReadingDTO dto) {
        Reading reading = readingRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Reading not found with id: " + id));
        Book book = dto.bookId() != null
            ? bookRepository.findById(dto.bookId())
                .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + dto.bookId()))
            : reading.getBook();
        validateReading(dto, book);
        reading.setBook(book);
        applyReadingFields(reading, dto);
        return toReadingDTO(readingRepository.save(reading));
    }

    @Transactional
    public void deleteReading(Long id) {
        if (!readingRepository.existsById(id)) {
            throw new ResourceNotFoundException("Reading not found with id: " + id);
        }
        readingRepository.deleteById(id);
    }

    private void validateReading(ReadingDTO dto, Book book) {
        List<FieldErrorItem> errors = new ArrayList<>();
        int currentYear = Year.now().getValue();

        if (dto.status() == null || !VALID_STATUSES.contains(dto.status())) {
            errors.add(new FieldErrorItem("status", "Invalid reading status."));
            throw new ValidationException(errors);
        }

        boolean allowsYearAndGrade = "Read".equals(dto.status()) || "Abandoned".equals(dto.status());
        if ("Read".equals(dto.status()) && dto.yearRead() == null) {
            errors.add(new FieldErrorItem("yearRead", "Year read is required when status is Read."));
        } else if (!allowsYearAndGrade && dto.yearRead() != null) {
            errors.add(new FieldErrorItem("yearRead", "Year read is only allowed when status is Read or Abandoned."));
        } else if (dto.yearRead() != null) {
            if (dto.yearRead() > currentYear) {
                errors.add(new FieldErrorItem("yearRead", "Year read cannot be in the future."));
            } else if (book.getPublicationYear() != null && dto.yearRead() < book.getPublicationYear()) {
                errors.add(new FieldErrorItem(
                    "yearRead",
                    "Year read cannot be earlier than the book's publication year (" + book.getPublicationYear() + ")."
                ));
            }
        }

        if (dto.grade() != null) {
            if (!allowsYearAndGrade) {
                errors.add(new FieldErrorItem("grade", "Grade is only allowed when status is Read or Abandoned."));
            } else {
                double g = dto.grade();
                if (g < 0.0 || g > 10.0 || Math.round(g * 10) % 5 != 0) {
                    errors.add(new FieldErrorItem("grade", "Grade must be between 0.0 and 10.0 in steps of 0.5."));
                }
            }
        }

        String priority = blankToNull(dto.priority());
        if (priority != null) {
            if (!"Want to read".equals(dto.status())) {
                errors.add(new FieldErrorItem("priority", "Priority is only allowed when status is Want to read."));
            } else if (!VALID_PRIORITIES.contains(priority)) {
                errors.add(new FieldErrorItem("priority", "Invalid priority value."));
            }
        }

        if (!errors.isEmpty()) throw new ValidationException(errors);
    }

    private void applyReadingFields(Reading reading, ReadingDTO dto) {
        reading.setStatus(dto.status());
        reading.setYearRead(dto.yearRead());
        reading.setGrade(dto.grade());
        reading.setRecommendedBy(blankToNull(dto.recommendedBy()));
        reading.setPriority("Want to read".equals(dto.status()) ? blankToNull(dto.priority()) : null);
        reading.setNotes(blankToNull(dto.notes()));
    }

    private ReadingDTO toReadingDTO(Reading r) {
        return new ReadingDTO(
            r.getId(),
            r.getBook().getId(),
            r.getStatus(),
            r.getYearRead(),
            r.getGrade(),
            r.getRecommendedBy(),
            r.getPriority(),
            r.getNotes()
        );
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}