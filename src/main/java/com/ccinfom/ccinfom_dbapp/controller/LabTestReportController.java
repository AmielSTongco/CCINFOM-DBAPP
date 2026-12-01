package com.ccinfom.ccinfom_dbapp.controller;

import com.ccinfom.ccinfom_dbapp.dto.LabTestReportResponseDTO;
import com.ccinfom.ccinfom_dbapp.service.LabTestReportService;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/labtest-reports")
public class LabTestReportController {

    private final LabTestReportService labTestReportService;

    public LabTestReportController(
            LabTestReportService labTestReportService) {
        this.labTestReportService = labTestReportService;
    }

    @GetMapping
    public ResponseEntity<LabTestReportResponseDTO> generateReport(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateFrom,

            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate dateTo,

            @RequestParam(required = false)
            String labNo,

            @RequestParam(required = false)
            String disease,

            @RequestParam(required = false)
            String specimen,

            @RequestParam(required = false)
            String result,

            @RequestParam(required = false)
            Long minInvestigationCount) {

        return ResponseEntity.ok(labTestReportService.generateReport(dateFrom, dateTo, labNo, disease, specimen, result, minInvestigationCount)
        );
    }
}
