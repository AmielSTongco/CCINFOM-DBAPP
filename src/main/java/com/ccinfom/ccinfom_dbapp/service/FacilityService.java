package com.ccinfom.ccinfom_dbapp.service;

import java.util.LinkedHashMap;
import java.util.Map;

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
}