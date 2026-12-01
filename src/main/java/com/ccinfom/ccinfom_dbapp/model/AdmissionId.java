package com.ccinfom.ccinfom_dbapp.model;

import java.io.Serializable;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class AdmissionId implements Serializable {

    private static final long serialVersionUID = 1L;

    @Column(name = "adm_no")
    private Integer admNo;

    @Column(name = "case_no")
    private String caseNo;

    public AdmissionId() {
    }

    public AdmissionId(Integer admNo, String caseNo) {
        this.admNo = admNo;
        this.caseNo = caseNo;
    }

    public Integer getAdmNo() {
        return admNo;
    }

    public void setAdmNo(Integer admNo) {
        this.admNo = admNo;
    }

    public String getCaseNo() {
        return caseNo;
    }

    public void setCaseNo(String caseNo) {
        this.caseNo = caseNo;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }

        if (!(obj instanceof AdmissionId)) {
            return false;
        }

        AdmissionId other = (AdmissionId) obj;

        return Objects.equals(admNo, other.admNo) && Objects.equals(caseNo, other.caseNo);
    }

    @Override
    public int hashCode() {
        return Objects.hash(admNo, caseNo);
    }
}