package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDate;
import java.time.LocalDateTime;

public final class CaseRequests {
    private CaseRequests() {
    }

    public record Registration(String patNo, String facNo, String localRef, String disease,
            LocalDateTime reportedAt, LocalDate onsetDate, String classification,
            LocalDate classDate, String remarks, String checkToken, boolean confirmedNewEpisode) {
    }

    // Identifying fields and episode residence are deliberately absent from reviewed edits.
    public record Review(String classification, LocalDate classDate, String status,
            String outcome, LocalDate outDate, LocalDate onsetDate, String remarks, boolean reviewed) {
    }

    public record Activity(String caseNo, String facNo, LocalDateTime attemptDate, String method,
            String contact, String finding, LocalDate nextDate, String staff, String remarks) {
    }

    public record Removal(String reason) {
    }

    public record Search(String q, String caseNo, String patNo, String name, String facNo,
            String disease, String classification, String status, LocalDate dateFrom, LocalDate dateTo) {
    }
}
