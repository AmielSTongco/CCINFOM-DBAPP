package com.ccinfom.ccinfom_dbapp.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.ccinfom.ccinfom_dbapp.model.Facility;
import com.ccinfom.ccinfom_dbapp.repository.FacilityRepository;

class FacilityServiceTest {

    private final FacilityRepository facilityRepository = org.mockito.Mockito.mock(FacilityRepository.class);
    private final FacilityService facilityService = new FacilityService(facilityRepository);

    @Test
    void createFacilityDefaultsStatusAndSavesRecord() {
        Facility facility = validFacility("Hospital");
        facility.setFacStat(null);
        when(facilityRepository.locationExists(1)).thenReturn(true);
        when(facilityRepository.facilityExists("FAC-1")).thenReturn(false);
        when(facilityRepository.getFacilityByNo("FAC-1")).thenReturn(facility);

        Facility created = facilityService.createDetails(facility);

        assertEquals("Active", created.getFacStat());
        verify(facilityRepository).create(facility);
    }

    @Test
    void typeChangeIsRejectedWhenFacilityHasParticipation() {
        Facility existing = validFacility("Hospital");
        Facility updated = validFacility("Laboratory");
        when(facilityRepository.locationExists(1)).thenReturn(true);
        when(facilityRepository.lockFacilityByNo("FAC-1")).thenReturn(true);
        when(facilityRepository.getFacilityByNo("FAC-1")).thenReturn(existing);
        when(facilityRepository.getFacilityDependencies("FAC-1")).thenReturn(List.of("admissions"));

        ResponseStatusException exception = assertThrows(
            ResponseStatusException.class,
            () -> facilityService.updateDetails("FAC-1", updated));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(facilityRepository, never()).deleteTypeDetails("FAC-1");
        verify(facilityRepository, never()).update("FAC-1", updated);
    }

    @Test
    void deleteIsRejectedWhenFacilityHasHistoricalRecords() {
        when(facilityRepository.lockFacilityByNo("FAC-1")).thenReturn(true);
        when(facilityRepository.getFacilityDependencies("FAC-1")).thenReturn(List.of("case reports"));

        ResponseStatusException exception = assertThrows(
            ResponseStatusException.class,
            () -> facilityService.deleteFacility("FAC-1"));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(facilityRepository, never()).delete("FAC-1");
    }

    private Facility validFacility(String type) {
        Facility facility = new Facility();
        facility.setFacNo("FAC-1");
        facility.setFacName("Facility One");
        facility.setFacType(type);
        facility.setOwner("Public");
        facility.setLocationId(1);
        facility.setContact("Contact Person");
        facility.setRegDate(LocalDate.of(2026, 1, 1));
        facility.setFacStat("Active");
        return facility;
    }
}
