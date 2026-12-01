package com.ccinfom.ccinfom_dbapp.dao;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PatientDAO {

    private final JdbcTemplate jdbc;

    public PatientDAO(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Map<String, Object>> getAllPatients() {
        return jdbc.queryForList("""
            SELECT      P.pat_no, P.last_name, P.first_name, P.middle_name,
                        P.birth_date, P.sex, P.reg_date, P.phone, L.address,
                        B.brgy_code, B.brgy_name, C.city_code, C.city_name
            FROM        patients P JOIN locations L
                        ON P.location_id = L.location_id
                        JOIN barangays B
                        ON L.brgy_code = B.brgy_code
                        JOIN cities C
                        ON B.city_code = C.city_code
            ORDER BY    P.last_name
            """);
    }

    public List<Map<String, Object>> getConfirmedCasesByCity() {
        return jdbc.queryForList("""
            SELECT      CT.city_code, CT.city_name,
                        COUNT(C.case_no) AS ConfirmedCases
            FROM        cases C JOIN locations L
                                ON C.location_id = L.location_id
                                JOIN barangays B
                                ON L.brgy_code = B.brgy_code
                                JOIN cities CT
                                ON B.city_code = CT.city_code
            WHERE       C.class = 'Confirmed'
            GROUP BY    CT.city_code, CT.city_name
            ORDER BY    ConfirmedCases DESC
            """);
    }

    public int countPatientsByAge(int minAge, int maxAge) {
        return jdbc.queryForObject("""
            SELECT      COUNT(P.pat_no) AS NumberOfPatients
            FROM        patients P
            WHERE       ? <= TIMESTAMPDIFF(YEAR, P.birth_date, CURRENT_DATE)
            AND         TIMESTAMPDIFF(YEAR, P.birth_date, CURRENT_DATE) <= ?
            """, Integer.class, minAge, maxAge);
    }

    public Map<String, Integer> getAgeDistribution() {
        Map<String, Integer> distribution = new LinkedHashMap<>();

        distribution.put("0-12", countPatientsByAge(0, 12));
        distribution.put("13-17", countPatientsByAge(13, 17));
        distribution.put("18-24", countPatientsByAge(18, 24));
        distribution.put("25-34", countPatientsByAge(25, 34));
        distribution.put("35-44", countPatientsByAge(35, 44));
        distribution.put("45-54", countPatientsByAge(45, 54));
        distribution.put("55-64", countPatientsByAge(55, 64));
        distribution.put("65+", countPatientsByAge(65, Integer.MAX_VALUE));

        return distribution;
    }

    public List<Map<String, Object>> getResidenceReport(
            String startDate, String endDate, String cityCode,
            String brgyCode, String disease, String classification, String outcome) {

        return jdbc.queryForList("""
            SELECT      B.brgy_name,
                        C.disease,
                        CT.city_name,
                        COUNT(C.case_no) AS CaseCount,
                        COUNT(DISTINCT(C.pat_no)) AS DistinctPatients,
                        SUM(CASE WHEN C.class = 'Confirmed' THEN 1 ELSE 0 END) AS ConfirmedCases
            FROM        cases C JOIN locations L
                                ON C.location_id = L.location_id
                                JOIN barangays B
                                ON L.brgy_code = B.brgy_code
                                JOIN cities CT
                                ON B.city_code = CT.city_code
            WHERE       ? <= DATE(C.reported_at)
            AND         DATE(C.reported_at) <= ?
            AND         (? IS NULL OR CT.city_code = ?)
            AND         (? IS NULL OR B.brgy_code = ?)
            AND         (? IS NULL OR C.disease = ?)
            AND         (? IS NULL OR C.class = ?)
            AND         (? IS NULL OR C.outcome = ?)
            GROUP BY    B.brgy_code, C.disease
            ORDER BY    CT.city_name, B.brgy_name, C.disease, CT.city_code, B.brgy_code
            """, startDate, endDate, cityCode, cityCode, brgyCode, brgyCode,
            disease, disease, classification, classification, outcome, outcome);
    }
}