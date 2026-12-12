package com.example.readingtracker.controller;

import com.example.readingtracker.dto.AuthorDTO;
import com.example.readingtracker.service.TrackerService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/authors")
public class AuthorController {
    private final TrackerService service;
    public AuthorController(TrackerService service) { this.service = service; }

    @GetMapping
    public List<AuthorDTO> getAll() { return service.listAuthors(); }

    @GetMapping("/{id}")
    public AuthorDTO getOne(@PathVariable Long id) { return service.getAuthor(id); }

    @PostMapping
    public ResponseEntity<AuthorDTO> create(@RequestBody AuthorDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createAuthor(dto));
    }

    @PutMapping("/{id}")
    public AuthorDTO update(@PathVariable Long id, @RequestBody AuthorDTO dto) {
        return service.updateAuthor(id, dto);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteAuthor(id);
        return ResponseEntity.noContent().build();
    }
}