package com.example.readingtracker.controller;

import com.example.readingtracker.dto.ReadingDTO;
import com.example.readingtracker.service.TrackerService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/readings")
public class ReadingController {
    private final TrackerService service;
    public ReadingController(TrackerService service) { this.service = service; }

    @GetMapping
    public List<ReadingDTO> getAll() { return service.listAllReadings(); }

    @PutMapping("/{id}")
    public ReadingDTO update(@PathVariable Long id, @RequestBody ReadingDTO dto) {
        return service.updateReading(id, dto);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteReading(id);
        return ResponseEntity.noContent().build();
    }
}