package com.ccinfom.ccinfom_dbapp.service;

import com.ccinfom.ccinfom_dbapp.dao.LabTestReportDAO;
import com.ccinfom.ccinfom_dbapp.dto.LabTestReportResponseDTO;

import org.springframework.stereotype.Service;

import java.time.LocalDate;

@Service
public class LabTestReportService {
    private final LabTestReportDAO labTestReportDAO;

    public LabTestReportService(LabTestReportDAO labTestReportDAO) {
        this.labTestReportDAO = labTestReportDAO;
    }

    public LabTestReportResponseDTO generateReport(LocalDate dateFrom, LocalDate dateTo, String labNo, String disease, String specimen, String result, Long minInvestigationCount) {
        if (dateFrom != null && dateTo != null && dateFrom.isAfter(dateTo)) {
            throw new IllegalArgumentException("Date From cannot be later than Date To.");
        }

        if (minInvestigationCount != null && minInvestigationCount < 1) {
            throw new IllegalArgumentException("Minimum investigation count must be at least 1.");
        }

        return labTestReportDAO.generateReport(dateFrom, dateTo, labNo, disease, specimen, result, minInvestigationCount);
    }
}
