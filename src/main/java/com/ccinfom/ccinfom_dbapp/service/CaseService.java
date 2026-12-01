package com.ccinfom.ccinfom_dbapp.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ccinfom.ccinfom_dbapp.model.CaseRecord;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Registration;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Review;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Search;
import com.ccinfom.ccinfom_dbapp.model.CoverageRow;
import com.ccinfom.ccinfom_dbapp.model.NotificationCheck;
import com.ccinfom.ccinfom_dbapp.repository.CaseRepository;

@Service
public class CaseService {
    private final CaseRepository cases;

    public CaseService(CaseRepository cases) {
        this.cases = cases;
    }

    public List<CaseRecord> search(Search filters) {
        CaseValidation.range(filters.dateFrom(), filters.dateTo());
        CaseValidation.optionalOption(filters.disease(), CaseValidation.DISEASES, "disease");
        CaseValidation.optionalOption(filters.classification(), CaseValidation.CLASSIFICATIONS, "classification");
        CaseValidation.optionalOption(filters.status(), CaseValidation.STATUSES, "status");
        return cases.search(filters);
    }

    public CaseRecord get(String caseNo) {
        return cases.find(caseNo).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found."));
    }

    public CaseRecord lock(String caseNo) {
        if (!cases.lockCase(caseNo)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found.");
        }
        return get(caseNo);
    }

    public Map<String, Object> patient(String patNo) {
        return cases.patient(patNo).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient or patient residence not found."));
    }

    public Map<String, Object> lookups() {
        return Map.of("diseases", CaseValidation.DISEASES, "facilities", cases.facilities(), "localities", cases.localities());
    }

    public List<CaseRecord> notifications(String patNo, String disease) {
        return search(new Search(null, null, patNo, null, null, disease, null, null, null, null));
    }

    public NotificationCheck check(String patNo, String disease) {
        CaseValidation.required(patNo, "Patient reference", 20);
        CaseValidation.option(disease, CaseValidation.DISEASES, "disease");
        patient(patNo);
        return new NotificationCheck(UUID.randomUUID().toString(), patNo, disease, LocalDateTime.now(),
                snapshot(notifications(patNo, disease)), NotificationCheck.State.CHECKED);
    }

    @Transactional
    public CaseRecord register(Registration request, NotificationCheck check) {
        String patNo = CaseValidation.required(request.patNo(), "Patient reference", 20);
        String facNo = CaseValidation.required(request.facNo(), "Reporting facility", 20);
        String localRef = CaseValidation.required(request.localRef(), "Facility notification reference", 60);
        CaseValidation.option(request.disease(), CaseValidation.DISEASES, "disease");
        CaseValidation.option(request.classification(), CaseValidation.CLASSIFICATIONS, "classification");
        CaseValidation.recordedTime(request.reportedAt(), "Notification timestamp");
        CaseValidation.length(request.remarks(), "Remarks", 600);
        validateOnset(request.onsetDate(), request.reportedAt().toLocalDate());

        if (check == null || !request.confirmedNewEpisode() || !check.token().equals(request.checkToken())
                || !check.patNo().equalsIgnoreCase(patNo) || !check.disease().equals(request.disease())
                || check.checkedAt().isBefore(LocalDateTime.now().minusMinutes(30))) {
            throw new IllegalArgumentException("Check existing notifications for this patient and disease, then confirm a new episode.");
        }
        NotificationCheck confirmed = check.confirm();
        if (!cases.lockPatient(patNo)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found.");
        }
        cases.lockEpisodes(patNo, request.disease());
        List<CaseRecord> existing = notifications(patNo, request.disease());
        if (!confirmed.snapshot().equals(snapshot(existing))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Notifications changed. Check them again before registering.");
        }
        for (CaseRecord earlier : existing) {
            if (!"Closed".equals(earlier.getStatus()) && !"Discarded".equals(earlier.getClassification())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "An active episode of this disease already exists: " + earlier.getCaseNo() + ". Review it first.");
            }
            if (!request.reportedAt().isAfter(earlier.getReportedAt())
                    || (request.onsetDate() != null && earlier.getOnsetDate() != null
                        && !request.onsetDate().isAfter(earlier.getOnsetDate()))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "A new episode must have later notification and onset dates than the earlier episode.");
            }
        }
        if (!cases.facilityExists(facNo)) {
            throw new IllegalArgumentException("Reporting facility not found.");
        }
        if (cases.notificationExists(facNo, localRef)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That facility notification reference already exists.");
        }
        Map<String, Object> patient = patient(patNo);
        LocalDate classDate = request.classDate();
        CaseValidation.reviewDate(classDate, request.reportedAt().toLocalDate(), "Classification date");
        CaseRecord record = new CaseRecord();
        record.setCaseNo("C-" + UUID.randomUUID().toString().replace("-", "").substring(0, 22));
        record.setPatNo(patNo);
        record.setFacNo(facNo);
        record.setLocalRef(localRef);
        record.setDisease(request.disease());
        record.setReportedAt(request.reportedAt());
        record.setOnsetDate(request.onsetDate());
        record.setClassification(request.classification());
        record.setClassDate(classDate);
        record.setStatus("Open");
        record.setOutcome("Unknown");
        record.setLocationId(cases.copyEpisodeResidence(((Number) patient.get("locationId")).intValue()));
        record.setRemarks(request.remarks());
        cases.insert(record);
        return get(record.getCaseNo());
    }

    @Transactional
    public CaseRecord review(String caseNo, Review request, String revision) {
        CaseRecord record = lock(caseNo);
        CaseValidation.currentRevision(revision, record.getRevision());
        if (!request.reviewed()) {
            throw new IllegalArgumentException("Confirm that you reviewed the case and its linked activities.");
        }
        CaseValidation.option(request.classification(), CaseValidation.CLASSIFICATIONS, "classification");
        CaseValidation.option(request.status(), CaseValidation.STATUSES, "status");
        CaseValidation.option(request.outcome(), CaseValidation.OUTCOMES, "outcome");
        CaseValidation.reviewDate(request.classDate(), record.getReportedAt().toLocalDate(), "Classification date");
        validateOnset(request.onsetDate(), record.getReportedAt().toLocalDate());
        CaseValidation.length(request.remarks(), "Remarks", 600);
        if ("Unknown".equals(request.outcome())) {
            if (request.outDate() != null) {
                throw new IllegalArgumentException("An unknown outcome cannot have an outcome date.");
            }
        } else if (request.outDate() != null || !"Recovering".equals(request.outcome())) {
            CaseValidation.outcomeDate(request.outDate());
        }
        record.setClassification(request.classification());
        record.setClassDate(request.classDate());
        record.setStatus(request.status());
        record.setOutcome(request.outcome());
        record.setOutDate(request.outDate());
        record.setOnsetDate(request.onsetDate());
        record.setRemarks(request.remarks());
        cases.updateReview(record);
        return get(caseNo);
    }

    @Transactional
    public void delete(String caseNo, String revision) {
        CaseRecord record = lock(caseNo);
        CaseValidation.currentRevision(revision, record.getRevision());
        if (cases.deleteIfUnreferenced(caseNo) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Case removal blocked: the case is referenced by follow-ups, laboratory tests, or admissions.");
        }
    }

    public Map<String, Long> followUpCounts() {
        return cases.followUpCounts();
    }

    public List<CoverageRow> coverage(LocalDate from, LocalDate to, String disease, String status, String locality, int minCount) {
        if (from == null || to == null || minCount < 0) {
            throw new IllegalArgumentException("Both reporting dates and a nonnegative minimum activity count are required.");
        }
        CaseValidation.range(from, to);
        CaseValidation.optionalOption(disease, CaseValidation.DISEASES, "disease");
        CaseValidation.optionalOption(status, CaseValidation.STATUSES, "status");
        return cases.coverage(from, to, disease, status, locality, minCount);
    }

    private static List<String> snapshot(List<CaseRecord> records) {
        return records.stream().map(CaseRecord::toString).toList();
    }

    private static void validateOnset(LocalDate onset, LocalDate reportedDate) {
        if (onset != null && (onset.isAfter(reportedDate) || onset.getYear() < 1000)) {
            throw new IllegalArgumentException("Onset date cannot be later than the notification date.");
        }
    }
}
