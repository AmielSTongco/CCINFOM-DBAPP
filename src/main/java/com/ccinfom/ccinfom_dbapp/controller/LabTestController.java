package com.ccinfom.ccinfom_dbapp.controller;

import com.ccinfom.ccinfom_dbapp.model.LabTest;
import com.ccinfom.ccinfom_dbapp.service.LabTestService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/labtests")
public class LabTestController {
    private final LabTestService labTestService;

    public LabTestController(LabTestService labTestService) {
        this.labTestService = labTestService;
    }

    // GET: Retrieve all investigations
    @GetMapping
    public ResponseEntity<List<LabTest>> getAllLabTests() {
        return ResponseEntity.ok(labTestService.getAllLabTests());
    }

    // GET: Retrieve one investigation
    @GetMapping("/{caseNo}/{testNo}")
    public ResponseEntity<LabTest> getLabTest(@PathVariable String caseNo, @PathVariable Integer testNo) {
        return labTestService.getLabTest(caseNo, testNo).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    // POST: Add an investigation
    @PostMapping
    public ResponseEntity<LabTest> addLabTest(@RequestBody LabTest labTest) {
        LabTest savedLabTest = labTestService.saveLabTest(labTest);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedLabTest);
    }

    // PUT: Update an investigation
    @PutMapping("/{caseNo}/{testNo}")
    public ResponseEntity<LabTest> updateLabTest(@PathVariable String caseNo, @PathVariable Integer testNo, @RequestBody LabTest labTest) {
        if (!caseNo.equals(labTest.getCaseNo()) || !testNo.equals(labTest.getTestNo())) {
            throw new IllegalArgumentException("The URL identifiers must match the investigation identifiers.");
        }

        return ResponseEntity.ok(labTestService.updateLabTest(labTest));
    }

    // DELETE: Delete an investigation
    @DeleteMapping("/{caseNo}/{testNo}")
    public ResponseEntity<Void> deleteLabTest(@PathVariable String caseNo, @PathVariable Integer testNo) {
        labTestService.deleteLabTest(caseNo, testNo);
        return ResponseEntity.noContent().build();
    }
}