package com.ccinfom.ccinfom_dbapp.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ccinfom.ccinfom_dbapp.model.CoverageRow;
import com.ccinfom.ccinfom_dbapp.service.CaseService;

@RestController
public class CaseReportController {
    private final CaseService cases;

    public CaseReportController(CaseService cases) {
        this.cases = cases;
    }

    @GetMapping("/api/reports/case-followup-counts")
    public Map<String, Long> followUpCounts() {
        return cases.followUpCounts();
    }

    @GetMapping("/api/reports/followup-coverage")
    public Map<String, Object> coverage(@RequestParam LocalDate dateFrom, @RequestParam LocalDate dateTo,
            @RequestParam(required = false) String disease, @RequestParam(required = false) String status,
            @RequestParam(required = false) String locality, @RequestParam(defaultValue = "0") int minCount) {
        List<CoverageRow> rows = cases.coverage(dateFrom, dateTo, disease, status, locality, minCount);
        return Map.of("rows", rows, "message", rows.isEmpty()
                ? "No cases qualify for the selected reporting dates, filters, and minimum activity count."
                : "Activity counts include all recorded follow-ups, including unsuccessful and declined attempts.");
    }
}
