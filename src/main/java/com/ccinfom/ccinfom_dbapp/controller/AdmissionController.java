package com.ccinfom.ccinfom_dbapp.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ccinfom.ccinfom_dbapp.model.Admission;
import com.ccinfom.ccinfom_dbapp.service.AdmissionService;

@RestController
@RequestMapping("/api/admissions")
public class AdmissionController {

    private final AdmissionService admissionService;

    public AdmissionController(AdmissionService admissionService) {
        this.admissionService = admissionService;
    }

    // GET ALL ADMISSIONS
    @GetMapping
    public ResponseEntity<List<Admission>> getAllAdmissions() {
        return ResponseEntity.ok(admissionService.getAllAdmissions());
    }

    // GET ONE ADMISSION
    @GetMapping("/{caseNo}/{admNo}")
    public ResponseEntity<Admission> getAdmission(
            @PathVariable String caseNo,
            @PathVariable Integer admNo) {

        return ResponseEntity.ok(
                admissionService.getAdmission(caseNo, admNo)
        );
    }

    // CREATE ADMISSION
    @PostMapping
    public ResponseEntity<Admission> createAdmission(
            @RequestBody Admission admission) {

        Admission createdAdmission = admissionService.createAdmission(admission);

        return ResponseEntity.status(HttpStatus.CREATED).body(createdAdmission);
    }

    // UPDATE ADMISSION
    @PutMapping("/{caseNo}/{admNo}")
    public ResponseEntity<Admission> updateAdmission(
            @PathVariable String caseNo,
            @PathVariable Integer admNo,
            @RequestBody Admission admission) {

        return ResponseEntity.ok(
                admissionService.updateAdmission(caseNo, admNo, admission)
        );
    }

    // DELETE ADMISSION
    @DeleteMapping("/{caseNo}/{admNo}")
    public ResponseEntity<Void> deleteAdmission(
            @PathVariable String caseNo,
            @PathVariable Integer admNo) {

        admissionService.deleteAdmission(caseNo, admNo);

        return ResponseEntity.noContent().build();
    }
}