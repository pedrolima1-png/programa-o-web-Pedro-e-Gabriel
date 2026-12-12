package com.example.readingtracker.dto;

import java.util.List;

public record ApiErrorResponse(int status, String message, List<FieldErrorItem> errors) {}