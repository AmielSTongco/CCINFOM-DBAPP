package com.ccinfom.ccinfom_dbapp.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.ccinfom.ccinfom_dbapp.model.CaseRecord;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Registration;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Review;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Search;
import com.ccinfom.ccinfom_dbapp.model.FollowUpRecord;
import com.ccinfom.ccinfom_dbapp.model.NotificationCheck;
import com.ccinfom.ccinfom_dbapp.service.CaseService;
import com.ccinfom.ccinfom_dbapp.service.FollowUpService;

@RestController
@RequestMapping("/api/cases")
public class CaseController {
    private static final String CHECK_SESSION_KEY = "member3.notificationCheck";
    private final CaseService cases;
    private final FollowUpService followups;

    public CaseController(CaseService cases, FollowUpService followups) {
        this.cases = cases;
        this.followups = followups;
    }

    @GetMapping
    public List<CaseRecord> search(@RequestParam(required = false) String q,
            @RequestParam(required = false) String caseNo, @RequestParam(required = false) String patNo,
            @RequestParam(required = false) String name, @RequestParam(required = false) String facNo,
            @RequestParam(required = false) String disease, @RequestParam(required = false) String classification,
            @RequestParam(required = false) String status, @RequestParam(required = false) LocalDate dateFrom,
            @RequestParam(required = false) LocalDate dateTo) {
        return cases.search(new Search(q, caseNo, patNo, name, facNo, disease, classification, status, dateFrom, dateTo));
    }

    @GetMapping("/lookups")
    public Map<String, Object> lookups() {
        return cases.lookups();
    }

    @GetMapping("/patients/{patNo}")
    public Map<String, Object> patient(@PathVariable String patNo) {
        return cases.patient(patNo);
    }

    @GetMapping("/check")
    public Map<String, Object> check(@RequestParam String patNo, @RequestParam String disease, HttpSession session) {
        session.removeAttribute(CHECK_SESSION_KEY);
        NotificationCheck check = cases.check(patNo.trim(), disease);
        session.setAttribute(CHECK_SESSION_KEY, check);
        return Map.of("token", check.token(), "cases", cases.notifications(check.patNo(), check.disease()));
    }

    @GetMapping("/{caseNo}")
    public CaseRecord get(@PathVariable String caseNo) {
        return cases.get(caseNo);
    }

    @GetMapping("/{caseNo}/followups")
    public List<FollowUpRecord> activities(@PathVariable String caseNo) {
        return followups.forCase(caseNo);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CaseRecord register(@RequestBody Registration request, HttpSession session) {
        CaseRecord result = cases.register(request, (NotificationCheck) session.getAttribute(CHECK_SESSION_KEY));
        session.removeAttribute(CHECK_SESSION_KEY);
        return result;
    }

    @PutMapping("/{caseNo}")
    public CaseRecord review(@PathVariable String caseNo, @RequestBody Review request,
            @RequestHeader(name = "If-Match", required = false) String revision) {
        return cases.review(caseNo, request, revision);
    }

    @DeleteMapping("/{caseNo}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String caseNo,
            @RequestHeader(name = "If-Match", required = false) String revision) {
        cases.delete(caseNo, revision);
    }
}
