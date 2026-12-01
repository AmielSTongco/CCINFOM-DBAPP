package com.ccinfom.ccinfom_dbapp.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Activity;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Removal;
import com.ccinfom.ccinfom_dbapp.model.FollowUpRecord;
import com.ccinfom.ccinfom_dbapp.service.FollowUpService;

@RestController
@RequestMapping("/api/followups")
public class FollowUpController {
    private final FollowUpService followups;

    public FollowUpController(FollowUpService followups) {
        this.followups = followups;
    }

    @GetMapping
    public List<FollowUpRecord> all() {
        return followups.all();
    }

    @GetMapping("/{caseNo}/{visitNo}")
    public FollowUpRecord get(@PathVariable String caseNo, @PathVariable int visitNo) {
        return followups.get(caseNo, visitNo);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FollowUpRecord create(@RequestBody Activity request) {
        return followups.create(request);
    }

    @PutMapping("/{caseNo}/{visitNo}")
    public FollowUpRecord update(@PathVariable String caseNo, @PathVariable int visitNo, @RequestBody Activity request,
            @RequestHeader(name = "If-Match", required = false) String revision) {
        return followups.update(caseNo, visitNo, request, revision);
    }

    @DeleteMapping("/{caseNo}/{visitNo}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String caseNo, @PathVariable int visitNo, @RequestBody Removal request,
            @RequestHeader(name = "If-Match", required = false) String revision) {
        followups.delete(caseNo, visitNo, request, revision);
    }
}
