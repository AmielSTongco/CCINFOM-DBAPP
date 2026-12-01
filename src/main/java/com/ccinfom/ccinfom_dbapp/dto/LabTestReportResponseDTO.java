package com.ccinfom.ccinfom_dbapp.dto;

import java.util.List;

public class LabTestReportResponseDTO {

    private List<LabTestReportDTO> reports;
    private Long totalDistinctCases;

    public LabTestReportResponseDTO() {
    }

    public LabTestReportResponseDTO(
            List<LabTestReportDTO> reports,
            Long totalDistinctCases) {
        this.reports = reports;
        this.totalDistinctCases = totalDistinctCases;
    }

    public List<LabTestReportDTO> getReports() {
        return reports;
    }

    public void setReports(List<LabTestReportDTO> reports) {
        this.reports = reports;
    }

    public Long getTotalDistinctCases() {
        return totalDistinctCases;
    }

    public void setTotalDistinctCases(Long totalDistinctCases) {
        this.totalDistinctCases = totalDistinctCases;
    }
}