package com.ccinfom.ccinfom_dbapp.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ccinfom.ccinfom_dbapp.dao.AdmissionDAO;
import com.ccinfom.ccinfom_dbapp.model.Admission;
import com.ccinfom.ccinfom_dbapp.model.AdmissionId;

@Service
public class AdmissionService {

    private final AdmissionDAO admissionDAO;

    private static final List<String> VALID_STATUSES = List.of("Admitted", "Discharged", "Transferred", "Died");

    public AdmissionService(AdmissionDAO admissionDAO) {
        this.admissionDAO = admissionDAO;
    }

    // GET ALL ADMISSIONS
    public List<Admission> getAllAdmissions() {
        return admissionDAO.findAll();
    }

    // GET ONE ADMISSION
    public Admission getAdmission(String caseNo, Integer admNo) {
        return admissionDAO.findById(admNo, caseNo).orElseThrow(() ->new RuntimeException("Admission not found."));
    }

    // CREATE ADMISSION
    @Transactional
    public Admission createAdmission(Admission admission) {
        validateAdmission(admission);
        AdmissionId id = admission.getId();

        if (admissionDAO.existsById(id.getAdmNo(), id.getCaseNo())) {
            throw new RuntimeException("Admission already exists.");
        }

        validateAdmissionChronology(admission, null);
        admissionDAO.insert(admission);

        if ("Died".equals(admission.getAdmStat())) {
            admissionDAO.updateCaseDeath(id.getCaseNo(), admission.getDischargeAt());
        }

        return admission;
    }

    // UPDATE ADMISSION
    public Admission updateAdmission(String caseNo,Integer admNo,Admission updatedAdmission) {
        Admission existingAdmission = getAdmission(caseNo, admNo);
        validateAdmission(updatedAdmission);
        validateAdmissionChronology(updatedAdmission, new AdmissionId(admNo, caseNo));

        if (!caseNo.equals(updatedAdmission.getId().getCaseNo()) || !admNo.equals(updatedAdmission.getId().getAdmNo())) {
            throw new RuntimeException("Admission ID cannot be changed.");
        }

        existingAdmission.setHospNo(updatedAdmission.getHospNo());
        existingAdmission.setHospRef(updatedAdmission.getHospRef());
        existingAdmission.setAdmittedAt(updatedAdmission.getAdmittedAt());
        existingAdmission.setDischargeAt(updatedAdmission.getDischargeAt());
        existingAdmission.setWard(updatedAdmission.getWard());
        existingAdmission.setAdmStat(updatedAdmission.getAdmStat());
        existingAdmission.setRemarks(updatedAdmission.getRemarks());

        admissionDAO.update(existingAdmission);

        if ("Died".equals(existingAdmission.getAdmStat())) {
            admissionDAO.updateCaseDeath(caseNo, existingAdmission.getDischargeAt());
        }

        return existingAdmission;
    }

    // DELETE ADMISSION
    public void deleteAdmission(String caseNo, Integer admNo) {

        Admission admission = getAdmission(caseNo, admNo);

        if (!"Admitted".equals(admission.getAdmStat())) {
            throw new RuntimeException("Completed admissions cannot be deleted.");
        }

        admissionDAO.delete(admNo, caseNo);
    }

    // PREVENT OVERLAPPING ADMISSIONS FOR THE SAME CASE
    private void validateAdmissionChronology(Admission admission, AdmissionId excludedId) {

        String caseNo = admission.getId().getCaseNo();
        LocalDateTime newStart = admission.getAdmittedAt();
        LocalDateTime newEnd = admission.getDischargeAt();
        List<Admission> existingAdmissions = admissionDAO.findByCaseNo(caseNo);

        for (Admission existing : existingAdmissions) {
            // Ignore the admission currently being updated.
            if (excludedId != null && Objects.equals(existing.getId().getAdmNo(), excludedId.getAdmNo()) && Objects.equals(existing.getId().getCaseNo(), excludedId.getCaseNo())) {
                continue;
            }

            LocalDateTime existingStart = existing.getAdmittedAt();
            LocalDateTime existingEnd = existing.getDischargeAt();

            // Check whether the two admission periods overlap.
            boolean newStartsBeforeExistingEnds = existingEnd == null || newStart.isBefore(existingEnd);
            boolean existingStartsBeforeNewEnds = newEnd == null || existingStart.isBefore(newEnd);

            if (newStartsBeforeExistingEnds && existingStartsBeforeNewEnds) {
                throw new RuntimeException("Admission dates overlap with another admission " + "under the same case.");
            }
        }
    }

    // VALIDATION
    private void validateAdmission(Admission admission) {
        if (admission == null || admission.getId() == null) {
            throw new RuntimeException("Admission ID is required.");
        }

        Integer admNo = admission.getId().getAdmNo();
        String caseNo = admission.getId().getCaseNo();

        if (admNo == null || admNo < 1 || admNo > 65535) {
            throw new RuntimeException("Admission number must be between 1 and 65535.");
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
        String status = admission.getAdmStat();

        if (status == null || !VALID_STATUSES.contains(status)) {
            throw new RuntimeException("Invalid admission status.");
        }

        // Admission status and discharge date must agree.
        if ("Admitted".equals(status) && dischargeAt != null) {
            throw new RuntimeException("An admitted patient cannot have a discharge date.");
        }

        if (!"Admitted".equals(status) && dischargeAt == null) {
            throw new RuntimeException("A discharge date is required for this admission status.");
        }

        // Discharge cannot happen before admission.
        if (dischargeAt != null && dischargeAt.isBefore(admittedAt)) {
            throw new RuntimeException("Discharge date cannot be before admission date.");
        }

        if (isBlankOrTooLong(admission.getWard(), 100)) {
            throw new RuntimeException("Valid ward is required.");
        }

        if (admission.getRemarks() != null && admission.getRemarks().length() > 600) {
            throw new RuntimeException("Remarks must not exceed 600 characters.");
        }
    }

    private boolean isBlankOrTooLong(String value, int maxLength) {
        return value == null || value.isBlank() || value.length() > maxLength;
    }
}