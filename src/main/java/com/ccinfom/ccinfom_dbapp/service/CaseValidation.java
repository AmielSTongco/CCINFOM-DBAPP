package com.ccinfom.ccinfom_dbapp.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class CaseValidation {
    static final List<String> DISEASES = List.of("Dengue", "Measles", "Leptospirosis", "Cholera", "Typhoid");
    static final List<String> CLASSIFICATIONS = List.of("Suspected", "Probable", "Confirmed", "Discarded");
    static final List<String> STATUSES = List.of("Open", "UnderReview", "Closed");
    static final List<String> OUTCOMES = List.of("Unknown", "Recovering", "Recovered", "Died");

    private CaseValidation() {
    }

    static String required(String value, String label, int maxLength) {
        if (value == null || value.isBlank() || value.trim().length() > maxLength) {
            throw new IllegalArgumentException(label + " is required and must not exceed " + maxLength + " characters.");
        }
        return value.trim();
    }

    static void length(String value, String label, int maxLength) {
        if (value != null && value.length() > maxLength) {
            throw new IllegalArgumentException(label + " must not exceed " + maxLength + " characters.");
        }
    }

    static void option(String value, List<String> allowed, String label) {
        if (!allowed.contains(value == null ? "" : value)) {
            throw new IllegalArgumentException("Select a valid " + label + ".");
        }
    }

    static void optionalOption(String value, List<String> allowed, String label) {
        if (value != null && !value.isBlank()) {
            option(value, allowed, label);
        }
    }

    static void range(LocalDate from, LocalDate to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new IllegalArgumentException("The starting date cannot be later than the ending date.");
        }
        if ((from != null && from.getYear() > 9998) || (to != null && to.getYear() > 9998)) {
            throw new IllegalArgumentException("Choose reporting dates before year 9999.");
        }
    }

    static void recordedTime(LocalDateTime value, String label) {
        if (value == null || value.isAfter(LocalDateTime.now()) || value.getYear() < 1000) {
            throw new IllegalArgumentException(label + " is required and cannot be in the future.");
        }
    }

    static void reviewDate(LocalDate value, LocalDate reportedDate, String label) {
        if (value == null || value.isBefore(reportedDate) || value.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException(label + " must be between the notification date and today.");
        }
    }

    static void outcomeDate(LocalDate value) {
        if (value == null || value.getYear() < 1000 || value.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("Outcome date is required, must be valid, and cannot be in the future.");
        }
    }

    static void currentRevision(String revision, String current) {
        String expected = revision == null ? "" : revision.trim();
        if (expected.length() >= 2 && expected.startsWith("\"") && expected.endsWith("\"")) {
            expected = expected.substring(1, expected.length() - 1);
        }
        if (!current.equals(expected)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This record has changed or its saved information is missing. Reload and review it before saving or removing it.");
        }
    }
}
