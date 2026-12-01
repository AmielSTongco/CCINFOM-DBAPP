package com.ccinfom.ccinfom_dbapp.controller;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ccinfom.ccinfom_dbapp.dao.PatientDAO;

@RestController
@RequestMapping("/api/patients")
public class PatientController {

    private final PatientDAO patientDAO;

    public PatientController(PatientDAO patientDAO) {
        this.patientDAO = patientDAO;
    }

    @GetMapping
    public List<Map<String, Object>> getAllPatients() {
        return patientDAO.getAllPatients();
    }

    @GetMapping("/confirmed-cases-by-city")
    public List<Map<String, Object>> getConfirmedCasesByCity() {
        return patientDAO.getConfirmedCasesByCity();
    }

    @GetMapping("/age-distribution")
    public Map<String, Integer> getAgeDistribution() {
        return patientDAO.getAgeDistribution();
    }

    @GetMapping("/residence-report")
    public List<Map<String, Object>> getResidenceReport(
            @RequestParam("startDate") String startDate,
            @RequestParam("endDate") String endDate,
            @RequestParam(required = false) String cityCode,
            @RequestParam(required = false) String brgyCode,
            @RequestParam(required = false) String disease,
            @RequestParam(required = false) String classification,
            @RequestParam(required = false) String outcome) {

        return patientDAO.getResidenceReport(startDate, endDate, cityCode,
            brgyCode, disease, classification, outcome);
    }
}