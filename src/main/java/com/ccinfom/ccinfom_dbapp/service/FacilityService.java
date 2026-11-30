package com.ccinfom.ccinfom_dbapp.service;

import org.springframework.stereotype.Service;

import com.ccinfom.ccinfom_dbapp.model.Facility;
import com.ccinfom.ccinfom_dbapp.repository.FacilityRepository;

@Service
public class FacilityService {

    private final FacilityRepository facilityRepository;

    public FacilityService(FacilityRepository facilityRepo) {
        this.facilityRepository = facilityRepo;
    }

    public Facility saveDetails(Facility facility) {
        return facilityRepository.save(facility);
    }
}