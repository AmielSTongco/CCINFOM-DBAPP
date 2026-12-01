package com.ccinfom.ccinfom_dbapp.controller;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice(assignableTypes = {CaseController.class, FollowUpController.class, CaseReportController.class})
public class CaseExceptionHandler {
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<String> validation(IllegalArgumentException exception) {
        return ResponseEntity.badRequest().body(exception.getMessage());
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<String> status(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode()).body(exception.getReason());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<String> malformedRequest() {
        return ResponseEntity.badRequest().body("Check the submitted fields, dates, and timestamps.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<String> dependencyConflict() {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body("The record conflicts with an existing reference or has related records. Refresh and review it again.");
    }
}
