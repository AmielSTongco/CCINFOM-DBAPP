
package com.ccinfom.ccinfom_dbapp.controller;

import com.ccinfom.ccinfom_dbapp.model.Investigations;
import com.ccinfom.ccinfom_dbapp.service.InvestigationsService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/investigations")
public class InvestigationsController {
    private final InvestigationsService investigationsService;

    public InvestigationsController(InvestigationsService investigationsService) {
        this.investigationsService = investigationsService;
    }

    @GetMapping
    public ResponseEntity<List<Investigations>> getAllInvestigations() {
        return ResponseEntity.ok(investigationsService.getAllInvestigations());
    }

    @GetMapping("/{investId}")
    public ResponseEntity<Investigations> getInvestigation(@PathVariable Integer investId) {
        return investigationsService.getInvestigation(investId).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }
}