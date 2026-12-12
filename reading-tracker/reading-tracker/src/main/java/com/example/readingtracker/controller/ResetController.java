package com.example.readingtracker.controller;

import com.example.readingtracker.service.SeedService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reset")
public class ResetController {
    private final SeedService seedService;
    public ResetController(SeedService seedService) { this.seedService = seedService; }

    @PostMapping
    public ResponseEntity<Void> reset() {
        seedService.resetAndLoadSeed();
        return ResponseEntity.noContent().build();
    }
}