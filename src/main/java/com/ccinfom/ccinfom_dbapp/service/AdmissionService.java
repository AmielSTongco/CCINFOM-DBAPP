package com.ccinfom.ccinfom_dbapp.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Service;

import com.ccinfom.ccinfom_dbapp.model.Admission;
import com.ccinfom.ccinfom_dbapp.model.AdmissionId;
import com.ccinfom.ccinfom_dbapp.repository.AdmissionRepository;

@Service
public class AdmissionService {

    private final AdmissionRepository admissionRepository;

    private static final List<String> VALID_STATUSES = List.of(
            "Admitted",
            "Discharged",
            "Transferred",
            "Died"
    );

    public AdmissionService(AdmissionRepository admissionRepository) {
        this.admissionRepository = admissionRepository;
    }

    // GET ALL ADMISSIONS
    public List<Admission> getAllAdmissions() {
        return admissionRepository.findAll();
    }

    // GET ONE ADMISSION
    public Admission getAdmission(String caseNo, Integer admNo) {
        AdmissionId id = new AdmissionId(admNo, caseNo);

        return admissionRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Admission not found."));
    }

    // CREATE ADMISSION
    public Admission createAdmission(Admission admission) {
        validateAdmission(admission);

        AdmissionId id = admission.getId();

        if (admissionRepository.existsById(id)) {
            throw new RuntimeException("Admission already exists.");
        }

        return admissionRepository.save(admission);
    }

    // UPDATE ADMISSION
    public Admission updateAdmission(String caseNo, Integer admNo, Admission updatedAdmission) {
        Admission existingAdmission = getAdmission(caseNo, admNo);

        validateAdmission(updatedAdmission);

        existingAdmission.setHospNo(updatedAdmission.getHospNo());
        existingAdmission.setHospRef(updatedAdmission.getHospRef());
        existingAdmission.setAdmittedAt(updatedAdmission.getAdmittedAt());
        existingAdmission.setDischargeAt(updatedAdmission.getDischargeAt());
        existingAdmission.setWard(updatedAdmission.getWard());
        existingAdmission.setAdmStat(updatedAdmission.getAdmStat());
        existingAdmission.setRemarks(updatedAdmission.getRemarks());

        return admissionRepository.save(existingAdmission);
    }

    // DELETE ADMISSION
    public void deleteAdmission(String caseNo, Integer admNo) {
        AdmissionId id = new AdmissionId(admNo, caseNo);

        if (!admissionRepository.existsById(id)) {
            throw new RuntimeException("Admission not found.");
        }

        admissionRepository.deleteById(id);
    }

    // VALIDATION
    private void validateAdmission(Admission admission) {

        if (admission == null || admission.getId() == null) {
            throw new RuntimeException("Admission ID is required.");
        }

        Integer admNo = admission.getId().getAdmNo();
        String caseNo = admission.getId().getCaseNo();

        if (admNo == null || admNo < 0 || admNo > 65535) {
            throw new RuntimeException("Admission number must be between 0 and 65535.");
        }

        if (caseNo == null || caseNo.isBlank() || caseNo.length() > 24) {
            throw new RuntimeException("Valid case number is required.");
        }

        if (isBlankOrTooLong(admission.getHospNo(), 20)) {
            throw new RuntimeException("Valid hospital number is required.");
        }

        if (isBlankOrTooLong(admission.getHospRef(), 60)) {
            throw new RuntimeException("Valid hospital reference is required.");
        }

        if (admission.getAdmittedAt() == null) {
            throw new RuntimeException("Admission date and time are required.");
        }

        LocalDateTime admittedAt = admission.getAdmittedAt();
        LocalDateTime dischargeAt = admission.getDischargeAt();

        if (dischargeAt != null && dischargeAt.isBefore(admittedAt)) {
            throw new RuntimeException("Discharge date cannot be before admission date.");
        }

        if (isBlankOrTooLong(admission.getWard(), 100)) {
            throw new RuntimeException("Valid ward is required.");
        }

        if (admission.getAdmStat() == null
                || !VALID_STATUSES.contains(admission.getAdmStat())) {
            throw new RuntimeException("Invalid admission status.");
        }

        if (admission.getRemarks() != null && admission.getRemarks().length() > 600) {
            throw new RuntimeException("Remarks must not exceed 600 characters.");
        }
    }

    private boolean isBlankOrTooLong(String value, int maxLength) {
        return value == null || value.isBlank() || value.length() > maxLength;
    }
}