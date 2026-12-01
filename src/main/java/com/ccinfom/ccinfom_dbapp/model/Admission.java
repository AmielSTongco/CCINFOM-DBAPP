package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDateTime;

public class Admission {

    private AdmissionId id;
    private String hospNo;
    private String hospRef;
    private LocalDateTime admittedAt;
    private LocalDateTime dischargeAt;
    private String ward;
    private String admStat;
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