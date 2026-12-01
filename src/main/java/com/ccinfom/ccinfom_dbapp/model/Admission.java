package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "admissions")
public class Admission {

    @EmbeddedId
    private AdmissionId id;

    @Column(name = "hosp_no", nullable = false, length = 20)
    private String hospNo;

    @Column(name = "hosp_ref", nullable = false, length = 60)
    private String hospRef;

    @Column(name = "admitted_at", nullable = false)
    private LocalDateTime admittedAt;

    @Column(name = "discharge_at")
    private LocalDateTime dischargeAt;

    @Column(name = "ward", nullable = false, length = 100)
    private String ward;

    @Column(name = "adm_stat", nullable = false)
    private String admStat;

    @Column(name = "remarks", length = 600)
    private String remarks;

    public Admission() {
    }

    public AdmissionId getId() {
        return id;
    }

    public void setId(AdmissionId id) {
        this.id = id;
    }

    public String getHospNo() {
        return hospNo;
    }

    public void setHospNo(String hospNo) {
        this.hospNo = hospNo;
    }

    public String getHospRef() {
        return hospRef;
    }

    public void setHospRef(String hospRef) {
        this.hospRef = hospRef;
    }

    public LocalDateTime getAdmittedAt() {
        return admittedAt;
    }

    public void setAdmittedAt(LocalDateTime admittedAt) {
        this.admittedAt = admittedAt;
    }

    public LocalDateTime getDischargeAt() {
        return dischargeAt;
    }

    public void setDischargeAt(LocalDateTime dischargeAt) {
        this.dischargeAt = dischargeAt;
    }

    public String getWard() {
        return ward;
    }

    public void setWard(String ward) {
        this.ward = ward;
    }

    public String getAdmStat() {
        return admStat;
    }

    public void setAdmStat(String admStat) {
        this.admStat = admStat;
    }

    public String getRemarks() {
        return remarks;
    }

    public void setRemarks(String remarks) {
        this.remarks = remarks;
    }
}