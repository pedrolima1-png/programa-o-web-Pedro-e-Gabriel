package com.example.readingtracker.controller;

import com.example.readingtracker.dto.BookDTO;
import com.example.readingtracker.dto.ReadingDTO;
import com.example.readingtracker.service.TrackerService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/books")
public class BookController {
    private final TrackerService service;
    public BookController(TrackerService service) { this.service = service; }

    @GetMapping
    public List<BookDTO> getAll() { return service.listBooks(); }

    @GetMapping("/{id}")
    public BookDTO getOne(@PathVariable Long id) { return service.getBook(id); }

    @PostMapping
    public ResponseEntity<BookDTO> create(@RequestBody BookDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createBook(dto));
    }

    @PutMapping("/{id}")
    public BookDTO update(@PathVariable Long id, @RequestBody BookDTO dto) {
        return service.updateBook(id, dto);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteBook(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/readings")
    public List<ReadingDTO> getReadings(@PathVariable Long id) {
        return service.listReadingsByBook(id);

    }

    @PostMapping("/{id}/readings")
    public ResponseEntity<ReadingDTO> addReading(@PathVariable Long id, @RequestBody ReadingDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createReading(id, dto));
    }
}