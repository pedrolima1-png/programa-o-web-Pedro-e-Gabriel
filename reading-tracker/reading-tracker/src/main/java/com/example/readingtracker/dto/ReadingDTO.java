package com.example.readingtracker.dto;

public record ReadingDTO(
    Long id,
    Long bookId,
    String status,
    Integer yearRead,
    Double grade,
    String recommendedBy,
    String priority,
    String notes
) {}