package com.ccinfom.ccinfom_dbapp.dto;

public class LabTestReportDTO {

    private String labName;
    private String labNo;
    private String labReference;
    private String disease;
    private String specimen;
    private String result;
    private Long investigationCount;
    private Long distinctCases;
    private Long totalDistinctCases;

    public LabTestReportDTO() {
    }

    public String getLabName() {
        return labName;
    }

    public void setLabName(String labName) {
        this.labName = labName;
    }

    public String getLabNo() {
        return labNo;
    }

    public void setLabNo(String labNo) {
        this.labNo = labNo;
    }

    public String getLabReference() {
        return labReference;
    }

    public void setLabReference(String labReference) {
        this.labReference = labReference;
    }

    public String getDisease() {
        return disease;
    }

    public void setDisease(String disease) {
        this.disease = disease;
    }

    public String getSpecimen() {
        return specimen;
    }

    public void setSpecimen(String specimen) {
        this.specimen = specimen;
    }

    public String getResult() {
        return result;
    }

    public void setResult(String result) {
        this.result = result;
    }

    public Long getInvestigationCount() {
        return investigationCount;
    }

    public void setInvestigationCount(Long investigationCount) {
        this.investigationCount = investigationCount;
    }

    public Long getDistinctCases() {
        return distinctCases;
    }

    public void setDistinctCases(Long distinctCases) {
        this.distinctCases = distinctCases;
    }

    public Long getTotalDistinctCases() {
        return totalDistinctCases;
    }

    public void setTotalDistinctCases(Long totalDistinctCases) {
        this.totalDistinctCases = totalDistinctCases;
    }
}