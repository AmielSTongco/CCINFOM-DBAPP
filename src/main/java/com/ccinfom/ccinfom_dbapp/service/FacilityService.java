package com.ccinfom.ccinfom_dbapp.service;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ccinfom.ccinfom_dbapp.model.Facility;
import com.ccinfom.ccinfom_dbapp.repository.FacilityRepository;

@Service
public class FacilityService {

    private static final Set<String> FACILITY_TYPES = Set.of("Hospital", "Laboratory", "HealthCenter");
    private static final Set<String> OWNERS = Set.of("Public", "Private", "Nonprofit");
    private static final Set<String> STATUSES = Set.of("Active", "Suspended", "Closed");
    private static final Set<String> EMERGENCY_SERVICES = Set.of("Available", "Unavailable", "Unknown");
    private static final long MAX_UNSIGNED_INT = 4_294_967_295L;

    private final FacilityRepository facilityRepository;

    public FacilityService(FacilityRepository facilityRepo) {
        this.facilityRepository = facilityRepo;
    }

    public Facility getFacilityDetails(String facNo) {
        Facility facility = facilityRepository.getFacilityByNo(facNo);
        if (facility == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Facility not found.");
        }
        return facility;
    }

    public Map<String, Object> getFacilityRestrictions(String facNo) {
        getFacilityDetails(facNo);
        List<String> dependencies = facilityRepository.getFacilityDependencies(facNo);

        Map<String, Object> restrictions = new LinkedHashMap<>();
        restrictions.put("dependencies", dependencies);
        restrictions.put("canChangeType", dependencies.isEmpty());
        restrictions.put("canDelete", dependencies.isEmpty());
        return restrictions;
    }

    @Transactional
    public Facility createDetails(Facility facility) {
        normalizeAndValidate(facility, true);

        if (facilityRepository.facilityExists(facility.getFacNo())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Facility reference already exists.");
        }

        try {
            facilityRepository.create(facility);
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Facility reference already exists.", exception);
        }

        return getFacilityDetails(facility.getFacNo());
    }

    @Transactional
    public Facility updateDetails(String facNo, Facility updatedFacility) {
        if (facNo == null || facNo.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Facility reference is required.");
        }
        facNo = facNo.trim();
        if (updatedFacility == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Facility details are required.");
        }
        if (updatedFacility.getFacNo() != null
                && !updatedFacility.getFacNo().isBlank()
                && !facNo.equals(updatedFacility.getFacNo().trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Facility reference cannot be changed.");
        }
        updatedFacility.setFacNo(facNo);
        normalizeAndValidate(updatedFacility, false);

        if (!facilityRepository.lockFacilityByNo(facNo)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Facility not found.");
        }

        Facility existingFacility = getFacilityDetails(facNo);
        boolean typeChanged = !existingFacility.getFacType().equals(updatedFacility.getFacType());
        if (typeChanged) {
            List<String> dependencies = facilityRepository.getFacilityDependencies(facNo);
            if (!dependencies.isEmpty()) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Facility type cannot be changed while it has linked " + String.join(", ", dependencies) + ".");
            }
            facilityRepository.deleteTypeDetails(facNo);
        }

        facilityRepository.update(facNo, updatedFacility);
        return getFacilityDetails(facNo);
    }

    @Transactional
    public void deleteFacility(String facNo) {
        if (facNo == null || facNo.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Facility reference is required.");
        }
        facNo = facNo.trim();
        if (!facilityRepository.lockFacilityByNo(facNo)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Facility not found.");
        }

        List<String> dependencies = facilityRepository.getFacilityDependencies(facNo);
        if (!dependencies.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Facility cannot be deleted while it has linked " + String.join(", ", dependencies) + ".");
        }

        facilityRepository.delete(facNo);
    }

    private void normalizeAndValidate(Facility facility, boolean creating) {
        if (facility == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Facility details are required.");
        }

        facility.setFacNo(trimToNull(facility.getFacNo()));
        facility.setFacName(trimToNull(facility.getFacName()));
        facility.setFacType(trimToNull(facility.getFacType()));
        facility.setOwner(trimToNull(facility.getOwner()));
        facility.setContact(trimToNull(facility.getContact()));
        facility.setPhone(trimToNull(facility.getPhone()));
        facility.setFacStat(trimToNull(facility.getFacStat()));
        facility.setBedCount(trimToNull(facility.getBedCount()));
        facility.setEmergSvc(trimToNull(facility.getEmergSvc()));
        facility.setCatchPop(trimToNull(facility.getCatchPop()));
        facility.setRhuNo(trimToNull(facility.getRhuNo()));
        facility.setLabLic(trimToNull(facility.getLabLic()));
        facility.setBiosafe(trimToNull(facility.getBiosafe()));

        requireText(facility.getFacNo(), 20, "Facility reference");
        requireText(facility.getFacName(), 150, "Facility name");
        requireText(facility.getFacType(), 20, "Facility type");
        requireText(facility.getOwner(), 20, "Facility ownership");
        requireText(facility.getContact(), 120, "Contact person");
        if (facility.getPhone() != null && facility.getPhone().length() > 30) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phone must not exceed 30 characters.");
        }
        if (facility.getLocationId() <= 0 || !facilityRepository.locationExists(facility.getLocationId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid facility location is required.");
        }
        if (facility.getRegDate() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Registration date is required.");
        }

        if (!FACILITY_TYPES.contains(facility.getFacType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid facility type.");
        }
        if (!OWNERS.contains(facility.getOwner())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid facility ownership.");
        }
        if (creating && facility.getFacStat() == null) {
            facility.setFacStat("Active");
        }
        if (facility.getFacStat() == null || !STATUSES.contains(facility.getFacStat())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid facility status.");
        }

        switch (facility.getFacType()) {
            case "Hospital" -> {
                validateUnsignedInt(facility.getBedCount(), "Bed count");
                validateOptionalEnum(facility.getEmergSvc(), EMERGENCY_SERVICES, "Emergency service status");
                rejectUnusedTypeDetails(facility.getCatchPop(), facility.getRhuNo(),
                    facility.getLabLic(), facility.getBiosafe());
            }
            case "HealthCenter" -> {
                validateUnsignedInt(facility.getCatchPop(), "Catchment population");
                validateOptionalText(facility.getRhuNo(), 30, "RHU number");
                rejectUnusedTypeDetails(facility.getBedCount(), facility.getEmergSvc(),
                    facility.getLabLic(), facility.getBiosafe());
            }
            case "Laboratory" -> {
                validateOptionalText(facility.getLabLic(), 60, "Laboratory license");
                validateOptionalText(facility.getBiosafe(), 60, "Biosafety level");
                rejectUnusedTypeDetails(facility.getBedCount(), facility.getEmergSvc(),
                    facility.getCatchPop(), facility.getRhuNo());
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid facility type.");
        }
    }

    private void validateUnsignedInt(String value, String fieldName) {
        if (value == null) {
            return;
        }
        try {
            long number = Long.parseLong(value);
            if (number < 0 || number > MAX_UNSIGNED_INT) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    fieldName + " must be between 0 and " + MAX_UNSIGNED_INT + ".");
            }
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldName + " must be a whole number.");
        }
    }

    private void validateOptionalEnum(String value, Set<String> validValues, String fieldName) {
        if (value != null && !validValues.contains(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid " + fieldName + ".");
        }
    }

    private void validateOptionalText(String value, int maxLength, String fieldName) {
        if (value != null && value.length() > maxLength) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                fieldName + " must not exceed " + maxLength + " characters.");
        }
    }

    private void rejectUnusedTypeDetails(String... values) {
        for (String value : values) {
            if (value != null) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Type-specific details do not match the selected facility type.");
            }
        }
    }

    private void requireText(String value, int maxLength, String fieldName) {
        if (value == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldName + " is required.");
        }
        if (value.length() > maxLength) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                fieldName + " must not exceed " + maxLength + " characters.");
        }
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    public Map<String, Object> getKpiSummary() {
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("Active", 0L);
        counts.put("Suspended", 0L);
        counts.put("Closed", 0L);

        for (Map<String, Object> row : facilityRepository.getFacilityStatusCounts()) {
            String stat = String.valueOf(row.get("fac_stat"));
            Object val = row.get("FacilityCount") != null ? row.get("FacilityCount") : row.get("facilitycount");
            if (counts.containsKey(stat) && val instanceof Number n) {
                counts.put(stat, n.longValue());
            }
        }

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalFacilities", facilityRepository.getTotalFacilityCount());
        kpis.put("activeFacilities", counts.get("Active"));
        kpis.put("suspendedFacilities", counts.get("Suspended"));
        kpis.put("closedFacilities", counts.get("Closed"));
        kpis.put("bedCapacity", facilityRepository.getTotalBedCapacity());
        kpis.put("catchPopulation", facilityRepository.getTotalCatchmentPopulation());
        return kpis;
    }

    public List<Map<String, Object>> getReportingFacilityActivity(LocalDate startDate, LocalDate endDate, String facType,
                                                                  String owner, String locality, String disease, String search) {
        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Start date must be on or before end date."
            );
        }

        return facilityRepository.getReportingFacilityActivity(
            startDate,
            endDate,
            blankToNull(facType),
            blankToNull(owner),
            blankToNull(locality),
            blankToNull(disease),
            blankToNull(search)
        );
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}