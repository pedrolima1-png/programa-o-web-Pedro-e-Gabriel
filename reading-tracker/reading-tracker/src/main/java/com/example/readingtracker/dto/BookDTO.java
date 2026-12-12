package com.example.readingtracker.dto;

import java.util.List;

public record BookDTO(
    Long id,
    String title,
    List<Long> authorIds,
    Integer publicationYear,
    String form,
    String mode,
    String content,
    List<Long> themeIds
) {}