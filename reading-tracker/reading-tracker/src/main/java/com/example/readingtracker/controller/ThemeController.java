package com.example.readingtracker.controller;

import com.example.readingtracker.dto.ThemeDTO;
import com.example.readingtracker.service.TrackerService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/themes")
public class ThemeController {
    private final TrackerService service;
    public ThemeController(TrackerService service) { this.service = service; }

    @GetMapping
    public List<ThemeDTO> getAll() { return service.listThemes(); }

    @PostMapping
    public ResponseEntity<ThemeDTO> create(@RequestBody ThemeDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createTheme(dto));
    }
}