package com.ccinfom.ccinfom_dbapp.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ccinfom.ccinfom_dbapp.model.Facility;
import com.ccinfom.ccinfom_dbapp.repository.FacilityRepository;
import com.ccinfom.ccinfom_dbapp.service.FacilityService;

@RestController
@RequestMapping("/api/facility")
public class FacilityController {

    private final FacilityRepository facilityRepository;
    private final FacilityService facilityService;

    public FacilityController(FacilityRepository facilityRepository, FacilityService facilityService) {
        this.facilityRepository = facilityRepository;
        this.facilityService = facilityService;
    }

    @GetMapping
    public List<Facility> getAllFacilities(
            @RequestParam(required = false) String facType,
            @RequestParam(required = false) String owner,
            @RequestParam(required = false) String locality,
            @RequestParam(required = false) String facStat) {

        return facilityRepository.getAllFacilities(facType, owner, locality, facStat);
    }

    @GetMapping("/{facNo}")
    public Facility getFacilityByNo(@PathVariable String facNo) {
        return facilityService.getFacilityDetails(facNo);
    }

    @GetMapping("/{facNo}/restrictions")
    public Map<String, Object> getFacilityRestrictions(@PathVariable String facNo) {
        return facilityService.getFacilityRestrictions(facNo);
    }

    @GetMapping("/summary-by-type")
    public List<Map<String, Object>> getFacilitySummaryByType() {
        return facilityRepository.getFacilitySummaryByType();
    }

    @GetMapping("/status-counts")
    public List<Map<String, Object>> getFacilityStatusCounts() {
        return facilityRepository.getFacilityStatusCounts();
    }

    @GetMapping("/count-by-city")
    public List<Map<String, Object>> getFacilityCountByCity() {
        return facilityRepository.getFacilityCountByCity();
    }

    @GetMapping("/location-options")
    public List<Map<String, Object>> getFacilityLocationOptions() {
        return facilityRepository.getFacilityLocationOptions();
    }

    @PostMapping
    public ResponseEntity<Facility> createFacility(@RequestBody Facility facility) {
        Facility createdFacility = facilityService.createDetails(facility);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdFacility);
    }

    @PutMapping("/{facNo}")
    public ResponseEntity<Facility> updateFacility(
            @PathVariable String facNo,
            @RequestBody Facility facility) {
        return ResponseEntity.ok(facilityService.updateDetails(facNo, facility));
    }

    @DeleteMapping("/{facNo}")
    public ResponseEntity<Void> deleteFacility(@PathVariable String facNo) {
        facilityService.deleteFacility(facNo);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/kpis")
    public Map<String, Object> getFacilityKpis() {
        return facilityService.getKpiSummary();
    }

    @GetMapping("/activity-report")
    public ResponseEntity<List<Map<String, Object>>> getReportingFacilityActivity(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String facType,
            @RequestParam(required = false) String owner,
            @RequestParam(required = false) String locality,
            @RequestParam(required = false) String disease,
            @RequestParam(required = false) String search
    ) {
        List<Map<String, Object>> rows = facilityService.getReportingFacilityActivity(
            startDate, endDate, facType, owner, locality, disease, search
        );
        return ResponseEntity.ok(rows);
    }
}   