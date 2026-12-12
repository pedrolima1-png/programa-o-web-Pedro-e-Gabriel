package com.example.readingtracker.controller;

import com.example.readingtracker.dto.CountryDTO;
import com.example.readingtracker.service.TrackerService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;

@RestController
@RequestMapping("/api/countries")
public class CountryController {
    private final TrackerService service;
    public CountryController(TrackerService service) { this.service = service; }

    @GetMapping
    public List<CountryDTO> getAll() { return service.listCountries(); }
}