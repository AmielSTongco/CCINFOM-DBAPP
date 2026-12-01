package com.ccinfom.ccinfom_dbapp.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ccinfom.ccinfom_dbapp.model.CaseRecord;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Activity;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Removal;
import com.ccinfom.ccinfom_dbapp.model.FollowUpRecord;
import com.ccinfom.ccinfom_dbapp.repository.CaseRepository;
import com.ccinfom.ccinfom_dbapp.repository.FollowUpRepository;

@Service
public class FollowUpService {
    private final FollowUpRepository followups;
    private final CaseRepository cases;
    private final CaseService caseService;

    public FollowUpService(FollowUpRepository followups, CaseRepository cases, CaseService caseService) {
        this.followups = followups;
        this.cases = cases;
        this.caseService = caseService;
    }

    public List<FollowUpRecord> all() {
        return followups.findAll();
    }

    public List<FollowUpRecord> forCase(String caseNo) {
        caseService.get(caseNo);
        return followups.forCase(caseNo);
    }

    public FollowUpRecord get(String caseNo, int visitNo) {
        return followups.find(caseNo, visitNo).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Follow-up activity not found."));
    }

    @Transactional
    public FollowUpRecord create(Activity request) {
        String caseNo = CaseValidation.required(request.caseNo(), "Case reference", 24);
        CaseRecord parent = caseService.lock(caseNo);
        FollowUpRecord activity = validated(request, parent);
        int visitNo = followups.nextVisitNo(caseNo);
        if (visitNo > 65535) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This case has reached the activity number limit.");
        }
        activity.setVisitNo(visitNo);
        followups.insert(activity);
        return get(caseNo, visitNo);
    }

    @Transactional
    public FollowUpRecord update(String caseNo, int visitNo, Activity request, String revision) {
        CaseRecord parent = caseService.lock(caseNo);
        FollowUpRecord saved = get(caseNo, visitNo);
        CaseValidation.currentRevision(revision, saved.getRevision());
        if (request.caseNo() != null && !caseNo.equalsIgnoreCase(request.caseNo().trim())) {
            throw new IllegalArgumentException("A follow-up cannot be moved to another case.");
        }
        FollowUpRecord activity = validated(request, parent);
        activity.setVisitNo(visitNo);
        followups.update(activity);
        return get(caseNo, visitNo);
    }

    @Transactional
    public void delete(String caseNo, int visitNo, Removal request, String revision) {
        caseService.lock(caseNo);
        FollowUpRecord saved = get(caseNo, visitNo);
        CaseValidation.currentRevision(revision, saved.getRevision());
        if (!"Entered in error".equals(request.reason())) {
            throw new IllegalArgumentException("Only an entry made in error can be removed. Real unsuccessful or declined attempts must remain.");
        }
        followups.delete(caseNo, visitNo);
    }

    private FollowUpRecord validated(Activity request, CaseRecord parent) {
        String facNo = CaseValidation.required(request.facNo(), "Activity facility", 20);
        if (!cases.followUpFacilityExists(facNo)) {
            throw new IllegalArgumentException("The activity facility must be a registered hospital or health center.");
        }
        CaseValidation.option(request.method(), List.of("Phone", "HomeVisit", "FacilityVisit"), "follow-up method");
        CaseValidation.option(request.contact(), List.of("Reached", "NotReached", "Declined"), "contact result");
        CaseValidation.recordedTime(request.attemptDate(), "Attempt timestamp");
        if (request.attemptDate().isBefore(parent.getReportedAt())) {
            throw new IllegalArgumentException("A follow-up cannot take place before the case was notified.");
        }
        if (request.nextDate() != null && request.nextDate().isBefore(request.attemptDate().toLocalDate())) {
            throw new IllegalArgumentException("Next follow-up date cannot be before the attempt date.");
        }
        String finding = null;
        if ("Reached".equals(request.contact())) {
            finding = CaseValidation.required(request.finding(), "Finding for a reached contact", 600);
        } else if (request.finding() != null && !request.finding().isBlank()) {
            throw new IllegalArgumentException("Only a reached contact can have findings. Use remarks for an unsuccessful or declined attempt.");
        }
        CaseValidation.length(request.remarks(), "Remarks", 600);
        FollowUpRecord activity = new FollowUpRecord();
        activity.setCaseNo(parent.getCaseNo());
        activity.setFacNo(facNo);
        activity.setAttemptDate(request.attemptDate());
        activity.setMethod(request.method());
        activity.setContact(request.contact());
        activity.setFinding(finding);
        activity.setNextDate(request.nextDate());
        activity.setStaff(CaseValidation.required(request.staff(), "Staff name", 120));
        activity.setRemarks(request.remarks());
        return activity;
    }
}
