package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "cases")
public class CaseRecord {

    @Id
    @Column(name = "case_no", nullable = false, length = 24)
    private String caseNo;

    @Column(name = "pat_no", nullable = false, length = 20)
    private String patNo;

    @Column(name = "fac_no", nullable = false, length = 20)
    private String facNo;

    @Column(name = "local_ref", nullable = false, length = 60)
    private String localRef;

    @Column(name = "disease", nullable = false, length = 30)
    private String disease;

    @Column(name = "onset_date")
    private LocalDate onsetDate;

    @Column(name = "reported_at", nullable = false)
    private LocalDateTime reportedAt;

    @Column(name = "`class`", nullable = false, length = 20)
    private String caseClass;

    @Column(name = "class_date", nullable = false)
    private LocalDate classDate;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "outcome", nullable = false, length = 20)
    private String outcome;

    @Column(name = "out_date")
    private LocalDate outDate;

    @Column(name = "location_id", nullable = false)
    private Integer locationId;

    @Column(name = "remarks", length = 600)
    private String remarks;

    public CaseRecord() {
    }

    public String getCaseNo() {
        return caseNo;
    }

    public void setCaseNo(String caseNo) {
        this.caseNo = caseNo;
    }

    public String getPatNo() {
        return patNo;
    }

    public void setPatNo(String patNo) {
        this.patNo = patNo;
    }

    public String getFacNo() {
        return facNo;
    }

    public void setFacNo(String facNo) {
        this.facNo = facNo;
    }

    public String getLocalRef() {
        return localRef;
    }

    public void setLocalRef(String localRef) {
        this.localRef = localRef;
    }

    public String getDisease() {
        return disease;
    }

    public void setDisease(String disease) {
        this.disease = disease;
    }

    public LocalDate getOnsetDate() {
        return onsetDate;
    }

    public void setOnsetDate(LocalDate onsetDate) {
        this.onsetDate = onsetDate;
    }

    public LocalDateTime getReportedAt() {
        return reportedAt;
    }

    public void setReportedAt(LocalDateTime reportedAt) {
        this.reportedAt = reportedAt;
    }

    public String getCaseClass() {
        return caseClass;
    }

    public void setCaseClass(String caseClass) {
        this.caseClass = caseClass;
    }

    public LocalDate getClassDate() {
        return classDate;
    }

    public void setClassDate(LocalDate classDate) {
        this.classDate = classDate;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getOutcome() {
        return outcome;
    }

    public void setOutcome(String outcome) {
        this.outcome = outcome;
    }

    public LocalDate getOutDate() {
        return outDate;
    }

    public void setOutDate(LocalDate outDate) {
        this.outDate = outDate;
    }

    public Integer getLocationId() {
        return locationId;
    }

    public void setLocationId(Integer locationId) {
        this.locationId = locationId;
    }

    public String getRemarks() {
        return remarks;
    }

    public void setRemarks(String remarks) {
        this.remarks = remarks;
    }
}
