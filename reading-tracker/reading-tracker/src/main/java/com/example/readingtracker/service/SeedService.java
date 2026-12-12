package com.example.readingtracker.service;

import com.example.readingtracker.dto.*;
import com.example.readingtracker.model.*;
import com.example.readingtracker.repository.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
public class SeedService {

    private final CountryRepository countryRepository;
    private final ThemeRepository themeRepository;
    private final AuthorRepository authorRepository;
    private final BookRepository bookRepository;
    private final ReadingRepository readingRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public SeedService(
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

    public boolean isDatabaseEmpty() {
        return countryRepository.count() == 0
            && themeRepository.count() == 0
            && authorRepository.count() == 0
            && bookRepository.count() == 0
            && readingRepository.count() == 0;
    }

    @Transactional
    public void loadSeedIfEmpty() {
        if (isDatabaseEmpty()) {
            loadSeed();
        }
    }

    @Transactional
    public void resetAndLoadSeed() {
        readingRepository.deleteAll();
        bookRepository.deleteAll();
        authorRepository.deleteAll();
        themeRepository.deleteAll();
        countryRepository.deleteAll();
        loadSeed();
    }

    @Transactional
    public void loadSeed() {
        try (InputStream is = new ClassPathResource("seed.json").getInputStream()) {
            SeedPayload seed = objectMapper.readValue(is, SeedPayload.class);

            Map<Long, Country> countryMap = new HashMap<>();
            if (seed.countries != null) {
                for (CountryDTO c : seed.countries) {
                    Country saved = countryRepository.save(new Country(c.name()));
                    countryMap.put(c.id(), saved);
                }
            }

            Map<Long, Theme> themeMap = new HashMap<>();
            if (seed.themes != null) {
                for (ThemeDTO t : seed.themes) {
                    Theme saved = themeRepository.save(new Theme(t.name()));
                    themeMap.put(t.id(), saved);
                }
            }

            Map<Long, Author> authorMap = new HashMap<>();
            if (seed.authors != null) {
                for (AuthorDTO a : seed.authors) {
                    Author author = new Author();
                    author.setName(a.name());
                    author.setCountry(a.countryId() != null ? countryMap.get(a.countryId()) : null);
                    author.setBirthDate(a.birthDate());
                    author.setDeathDate(a.deathDate());
                    Author saved = authorRepository.save(author);
                    authorMap.put(a.id(), saved);
                }
            }

            Map<Long, Book> bookMap = new HashMap<>();
            if (seed.books != null) {
                for (BookDTO b : seed.books) {
                    Book book = new Book();
                    book.setTitle(b.title());
                    book.setPublicationYear(b.publicationYear());
                    book.setForm(b.form());
                    book.setMode(b.mode());
                    book.setContent(b.content());
                    if (b.authorIds() != null) {
                        book.setAuthors(new ArrayList<>(
                            b.authorIds().stream().map(authorMap::get).filter(Objects::nonNull).toList()
                        ));
                    }
                    if (b.themeIds() != null) {
                        book.setThemes(new ArrayList<>(
                            b.themeIds().stream().map(themeMap::get).filter(Objects::nonNull).toList()
                        ));
                    }
                    Book saved = bookRepository.save(book);
                    bookMap.put(b.id(), saved);
                }
            }

            if (seed.readings != null) {
                for (ReadingDTO r : seed.readings) {
                    Book linkedBook = bookMap.get(r.bookId());
                    if (linkedBook != null) {
                        Reading reading = new Reading();
                        reading.setBook(linkedBook);
                        reading.setStatus(r.status());
                        reading.setYearRead(r.yearRead());
                        reading.setGrade(r.grade());
                        reading.setRecommendedBy(r.recommendedBy());
                        reading.setPriority(r.priority());
                        reading.setNotes(r.notes());
                        readingRepository.save(reading);
                    }
                }
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to load seed.json", e);
        }
    }
}