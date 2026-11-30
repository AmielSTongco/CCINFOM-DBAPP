package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "followups")
public class Followup {

    @EmbeddedId
    private FollowupId id;

    @Column(name = "fac_no", nullable = false, length = 20)
    private String facNo;

    @Column(name = "followup_at", nullable = false)
    private LocalDateTime followupAt;

    @Column(name = "method", nullable = false, length = 20)
    private String method;

    @Column(name = "contact", nullable = false, length = 20)
    private String contact;

    @Column(name = "finding", length = 600)
    private String finding;

    @Column(name = "next_date")
    private LocalDate nextDate;

    @Column(name = "staff", nullable = false, length = 120)
    private String staff;

    @Column(name = "remarks", length = 600)
    private String remarks;

    public Followup() {
    }

    public FollowupId getId() {
        return id;
    }

    public void setId(FollowupId id) {
        this.id = id;
    }

    public String getFacNo() {
        return facNo;
    }

    public void setFacNo(String facNo) {
        this.facNo = facNo;
    }

    public LocalDateTime getFollowupAt() {
        return followupAt;
    }

    public void setFollowupAt(LocalDateTime followupAt) {
        this.followupAt = followupAt;
    }

    public String getMethod() {
        return method;
    }

    public void setMethod(String method) {
        this.method = method;
    }

    public String getContact() {
        return contact;
    }

    public void setContact(String contact) {
        this.contact = contact;
    }

    public String getFinding() {
        return finding;
    }

    public void setFinding(String finding) {
        this.finding = finding;
    }

    public LocalDate getNextDate() {
        return nextDate;
    }

    public void setNextDate(LocalDate nextDate) {
        this.nextDate = nextDate;
    }

    public String getStaff() {
        return staff;
    }

    public void setStaff(String staff) {
        this.staff = staff;
    }

    public String getRemarks() {
        return remarks;
    }

    public void setRemarks(String remarks) {
        this.remarks = remarks;
    }
}
