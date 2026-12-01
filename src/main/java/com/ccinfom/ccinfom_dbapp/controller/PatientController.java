package com.ccinfom.ccinfom_dbapp.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.ccinfom.ccinfom_dbapp.dao.PatientDAO;
import com.ccinfom.ccinfom_dbapp.model.PatientRequest;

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

    @GetMapping("/localities")
    public List<Map<String, Object>> getLocalities() {
        return patientDAO.getLocalities();
    }

    @GetMapping("/{patNo}")
    public Map<String, Object> getPatientByNo(@PathVariable("patNo") String patNo) {
        return patientDAO.getPatientByNo(patNo);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addPatient(@RequestBody PatientRequest patient) {
        return patientDAO.addPatient(patient);
    }

    @PutMapping("/{patNo}")
    public Map<String, Object> updatePatient(@PathVariable("patNo") String patNo, @RequestBody PatientRequest patient) {
        return patientDAO.updatePatient(patNo, patient);
    }

    @DeleteMapping("/{patNo}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePatient(@PathVariable("patNo") String patNo) {
        patientDAO.deletePatient(patNo);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handlePatientError(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode())
            .body(Map.of("message", error.getReason() == null ? "Request failed." : error.getReason()));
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

    @GetMapping("/confirmed-cases-vs-total")
    @ResponseBody
    public List<Map<String, Object>> getConfirmedCasesVsTotalByDisease() {
        return patientDAO.getConfirmedCasesVsTotalByDisease();
    }
}