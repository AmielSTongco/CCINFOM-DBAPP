package com.ccinfom.ccinfom_dbapp.model;

import java.io.Serializable;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class FollowupId implements Serializable {

    @Column(name = "case_no", nullable = false, length = 24)
    private String caseNo;

    @Column(name = "visit_no", nullable = false)
    private Integer visitNo;

    public FollowupId() {
    }

    public FollowupId(String caseNo, Integer visitNo) {
        this.caseNo = caseNo;
        this.visitNo = visitNo;
    }

    public String getCaseNo() {
        return caseNo;
    }

    public void setCaseNo(String caseNo) {
        this.caseNo = caseNo;
    }

    public Integer getVisitNo() {
        return visitNo;
    }

    public void setVisitNo(Integer visitNo) {
        this.visitNo = visitNo;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof FollowupId that)) return false;
        return Objects.equals(caseNo, that.caseNo) && Objects.equals(visitNo, that.visitNo);
    }

    @Override
    public int hashCode() {
        return Objects.hash(caseNo, visitNo);
    }
}