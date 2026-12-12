package com.example.readingtracker.exception;

import com.example.readingtracker.dto.FieldErrorItem;
import java.util.List;

public class ValidationException extends RuntimeException {
    private final List<FieldErrorItem> errors;

    public ValidationException(List<FieldErrorItem> errors) {
        super("Validation failed");
        this.errors = errors;
    }

    public List<FieldErrorItem> getErrors() { return errors; }
}