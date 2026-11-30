package com.ccinfom.ccinfom_dbapp.service;

import com.ccinfom.ccinfom_dbapp.model.LabTest;
import com.ccinfom.ccinfom_dbapp.model.LabTestId;
import com.ccinfom.ccinfom_dbapp.repository.LabTestRepository;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class LabTestService {
    private final LabTestRepository labTestRepository;

    public LabTestService(LabTestRepository labTestRepository) {
        this.labTestRepository = labTestRepository;
    }

    // Retrieve all investigations
    public List<LabTest> getAllLabTests() {
        return labTestRepository.findAll();
    }

    // Retrieve an investigation using its composite primary key
    public Optional<LabTest> getLabTest(String caseNo, Integer testNo) {
        LabTestId id = new LabTestId(caseNo, testNo);
        return labTestRepository.findById(id);
    }

    // Add an investigation
    public LabTest saveLabTest(LabTest labTest) {
        validateLabTest(labTest);
        LabTestId id = new LabTestId(labTest.getCaseNo(), labTest.getTestNo());

        if (labTestRepository.existsById(id)) {
            throw new IllegalArgumentException("This Case Reference and Test Number combination already exists.");
        }

        return labTestRepository.save(labTest);
    }

    // Update a Pending investigation
    public LabTest updateLabTest(LabTest labTest) {
        validateLabTest(labTest);
        LabTestId id = new LabTestId(labTest.getCaseNo(), labTest.getTestNo());
        LabTest existing = labTestRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Investigation record not found."));

        if (!"Pending".equals(existing.getResult())) {
            throw new IllegalArgumentException("Completed investigations cannot be edited.");
        }

        return labTestRepository.save(labTest);
    }

    // Delete a Pending investigation
    public void deleteLabTest(String caseNo, Integer testNo) {
        LabTestId id = new LabTestId(caseNo, testNo);
        LabTest existing = labTestRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Investigation record not found."));

        if (!"Pending".equals(existing.getResult())) {
            throw new IllegalArgumentException("Completed investigations cannot be deleted.");
        }

        labTestRepository.delete(existing);
    }

    // Validate investigation fields and chronology
    private void validateLabTest(LabTest labTest) {
        // Required fields
        if (labTest.getCaseNo() == null || labTest.getCaseNo().isBlank()) {
            throw new IllegalArgumentException("Case Reference Number is required.");
        }

        if (labTest.getTestNo() == null || labTest.getTestNo() < 1 || labTest.getTestNo() > 65535) {
            throw new IllegalArgumentException("Test Number must be between 1 and 65,535.");
        }

        if (labTest.getLabNo() == null || labTest.getLabNo().isBlank()) {
            throw new IllegalArgumentException("Laboratory Number is required.");
        }

        if (labTest.getLabRef() == null || labTest.getLabRef().isBlank()) {
            throw new IllegalArgumentException("Laboratory Reference is required.");
        }
        if (labTest.getInvestId() == null) {
            throw new IllegalArgumentException("Test Name is required.");
        }

        if (labTest.getSpecimen() == null || labTest.getSpecimen().isBlank()) {
            throw new IllegalArgumentException("Specimen is required.");
        }

        if (labTest.getReceivedAt() == null) {
            throw new IllegalArgumentException("Date and Time Received is required.");
        }

        if (labTest.getResult() == null || labTest.getResult().isBlank()) {
            throw new IllegalArgumentException("Result is required.");
        }

        // Valid specimen values
        List<String> validSpecimens = List.of(
            "Blood", "Serum", "Stool", "Urine", "Swab"
        );

        if (!validSpecimens.contains(labTest.getSpecimen())) {
            throw new IllegalArgumentException("Invalid specimen type.");
        }

        // Valid result values
        List<String> validResults = List.of("Pending", "Positive", "Negative", "Inconclusive", "Invalid");

        if (!validResults.contains(labTest.getResult())) {
            throw new IllegalArgumentException("Invalid investigation result.");
        }

        // Date chronology validation
        if (labTest.getTakenAt() != null && labTest.getReceivedAt().isBefore(labTest.getTakenAt())) {
            throw new IllegalArgumentException("Date Received cannot be earlier than Date Taken.");
        }

        if ("Pending".equals(labTest.getResult())) {
            if (labTest.getResultAt() != null) {
                throw new IllegalArgumentException("Pending investigations cannot have a Result Date.");
            }

        } 
        
        else {
            if (labTest.getResultAt() == null) {
                throw new IllegalArgumentException("Completed investigations require a Result Date.");
            }

            if (labTest.getResultAt().isBefore(labTest.getReceivedAt())) {
                throw new IllegalArgumentException("Date Resulted cannot be earlier than Date Received.");
            }
        }
    }
}