package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDate;
import java.time.LocalDateTime;

import lombok.Data;

@Data
public class CaseRecord {
    private String caseNo;
    private String patNo;
    private String patientName;
    private String facNo;
    private String facilityName;
    private String localRef;
    private String disease;
    private LocalDate onsetDate;
    private LocalDateTime reportedAt;
    private String classification;
    private LocalDate classDate;
    private String status;
    private String outcome;
    private LocalDate outDate;
    private Integer locationId;
    private String locality;
    private String localityCode;
    private String address;
    private String barangayCode;
    private String barangayName;
    private String cityCode;
    private String cityName;
    private String remarks;
}
