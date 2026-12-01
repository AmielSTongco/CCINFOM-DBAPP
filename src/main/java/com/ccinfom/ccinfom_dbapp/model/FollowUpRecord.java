package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDate;
import java.time.LocalDateTime;

import lombok.Data;

@Data
public class FollowUpRecord {
    private String caseNo;
    private Integer visitNo;
    private String facNo;
    private String facilityName;
    private LocalDateTime attemptDate;
    private String method;
    private String contact;
    private String finding;
    private LocalDate nextDate;
    private String staff;
    private String remarks;

    public String getRevision() {
        return RecordRevision.of(caseNo, visitNo, facNo, attemptDate, method, contact,
                finding, nextDate, staff, remarks);
    }

    public String getAttemptStatus() {
        if ("Reached".equals(contact)) {
            return "Successful contact";
        }
        return "Declined".equals(contact) ? "Declined" : "Unsuccessful";
    }
}
