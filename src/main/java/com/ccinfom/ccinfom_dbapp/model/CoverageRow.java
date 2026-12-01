package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDateTime;

public record CoverageRow(String caseNo, String patNo, String diseaseName, String facNo,
        String facilityName, long activityCount, LocalDateTime latestActivity) {
}
