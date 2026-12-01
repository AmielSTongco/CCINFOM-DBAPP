package com.ccinfom.ccinfom_dbapp.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "labtests")
@IdClass(LabTestId.class)
public class LabTest {

    @Id
    @Column(name = "case_no", length = 24)
    private String caseNo;

    @Id
    @Column(name = "test_no")
    private Integer testNo;

    @Column(name = "lab_no", length = 20)
    private String labNo;

    @Column(name = "lab_ref", length = 60)
    private String labRef;

    @Column(name = "invest_id")
    private Integer investId;

    @Column(name = "specimen")
    private String specimen;

    @Column(name = "taken_at")
    private LocalDateTime takenAt;

    @Column(name = "received_at", nullable = false)
    private LocalDateTime receivedAt;

    @Column(name = "result")
    private String result;

    @Column(name = "result_at")
    private LocalDateTime resultAt;

    @Column(name = "remarks")
    private String remarks;

    public LabTest() {
    }

    // Getters and setters

    public String getCaseNo() {
        return caseNo;
    }

    public void setCaseNo(String caseNo) {
        this.caseNo = caseNo;
    }

    public Integer getTestNo() {
        return testNo;
    }

    public void setTestNo(Integer testNo) {
        this.testNo = testNo;
    }

    public String getLabNo() {
        return labNo;
    }

    public void setLabNo(String labNo) {
        this.labNo = labNo;
    }

    public String getLabRef() {
        return labRef;
    }

    public void setLabRef(String labRef) {
        this.labRef = labRef;
    }

    public Integer getInvestId() {
        return investId;
    }

    public void setInvestId(Integer investId) {
        this.investId = investId;
    }

    public String getSpecimen() {
        return specimen;
    }

    public void setSpecimen(String specimen) {
        this.specimen = specimen;
    }

    public LocalDateTime getTakenAt() {
        return takenAt;
    }

    public void setTakenAt(LocalDateTime takenAt) {
        this.takenAt = takenAt;
    }

    public LocalDateTime getReceivedAt() {
        return receivedAt;
    }

    public void setReceivedAt(LocalDateTime receivedAt) {
        this.receivedAt = receivedAt;
    }

    public String getResult() {
        return result;
    }

    public void setResult(String result) {
        this.result = result;
    }

    public LocalDateTime getResultAt() {
        return resultAt;
    }

    public void setResultAt(LocalDateTime resultAt) {
        this.resultAt = resultAt;
    }

    public String getRemarks() {
        return remarks;
    }

    public void setRemarks(String remarks) {
        this.remarks = remarks;
    }
}