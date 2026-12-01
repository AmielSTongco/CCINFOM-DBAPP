package com.ccinfom.ccinfom_dbapp.dao;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ccinfom.ccinfom_dbapp.model.PatientRequest;      

@Repository
public class PatientDAO {

    private final JdbcTemplate jdbc;

    public PatientDAO(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private int createLocation(String address, String brgyCode) {
        for(int attempt = 0; attempt < 10; attempt++) {
            int locationId = ThreadLocalRandom.current().nextInt(1, Integer.MAX_VALUE);

            try {
                jdbc.update("""
                    INSERT INTO locations (location_id, address, brgy_code)
                    VALUES (?, ?, ?)
                    """, locationId, address, brgyCode);

                return locationId;
            }
            catch(DuplicateKeyException error) {
                continue;
            }
        }

        throw new ResponseStatusException(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "Failed to generate a unique location ID."
        );
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Map<String, Object> addPatient(PatientRequest patient) {
        validatePatient(patient);

        int locationId = createLocation(patient.address(), patient.brgyCode());

        for(int attempt = 0; attempt < 10; attempt++) {
            String patNo = generatePatientNumber();

            try {
                jdbc.update("""
                    INSERT INTO patients (
                        pat_no, last_name, first_name, middle_name,
                        birth_date, sex, location_id, phone, reg_date
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_DATE)
                    """, patNo, patient.lastName(), patient.firstName(),
                    patient.middleName(), patient.birthDate(), patient.sex(),
                    locationId, patient.phone());

                return getPatientByNo(patNo);
            } catch(DuplicateKeyException error) {
                if(attempt == 9) {
                    throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Could not allocate a unique patient number. Please try again.",
                        error
                    );
                }
            }
        }

        throw new ResponseStatusException(
            HttpStatus.CONFLICT,
            "Could not allocate a unique patient number. Please try again."
        );
    }

    private String generatePatientNumber() {
        Long nextNumber = jdbc.queryForObject("""
            SELECT      COALESCE(MAX(CAST(SUBSTRING(pat_no, 5) AS UNSIGNED)), 0) + 1
            FROM        patients
            WHERE       pat_no REGEXP '^PAT-[0-9]{5}$'
            """, Long.class);

        if(nextNumber == null || nextNumber > 99_999) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "The patient number sequence has reached its five-digit limit."
            );
        }

        return "PAT-" + String.format(Locale.ROOT, "%05d", nextNumber);
    }

    @Transactional
    public Map<String, Object> updatePatient(String patNo, PatientRequest patient) {
        validatePatient(patient);

        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT      P.location_id, L.address, L.brgy_code
            FROM        patients P JOIN locations L
                                   ON P.location_id = L.location_id
            WHERE       P.pat_no = ?
            FOR UPDATE
            """, patNo);

        if(rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found.");  
        }

        Map<String, Object> current = rows.get(0);
        int locationId = ((Number) current.get("location_id")).intValue();

        // preserve historical locations when residence changes
        if(!patient.address().equals(current.get("address")) ||
        !patient.brgyCode().equals(current.get("brgy_code"))) {
            locationId = createLocation(patient.address(), patient.brgyCode());
        }

        jdbc.update("""
            UPDATE      patients
            SET         last_name = ?,
                        first_name = ?,
                        middle_name = ?,
                        birth_date = ?,
                        sex = ?,
                        location_id = ?,
                        phone = ?
            WHERE       pat_no = ?
            """, patient.lastName(), patient.firstName(),
            patient.middleName(), patient.birthDate(), patient.sex(),
            locationId, patient.phone(), patNo);

        return getPatientByNo(patNo);
    }

    @Transactional
    public void deletePatient(String patNo) {
        try {
            int deleted = jdbc.update("""
                DELETE FROM patients
                WHERE pat_no = ?
                """, patNo);

            if(deleted == 0) {      
                throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Patient not found."
                );
            }
        }
        catch(DataIntegrityViolationException error) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Cannot delete a patient with dependent records."
            );
        }
    }

        public Map<String, Object> getPatientByNo(String patNo) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
            SELECT  P.pat_no, P.last_name, P.first_name, P.middle_name,
                    P.birth_date, P.sex, P.reg_date, P.phone, L.address,
                    B.brgy_code, B.brgy_name, C.city_code, C.city_name
            FROM    patients P  JOIN locations L
                                ON P.location_id = L.location_id
                                JOIN barangays B
                                ON L.brgy_code = B.brgy_code
                                JOIN cities C
                                ON B.city_code = C.city_code
            WHERE   P.pat_no = ?
            """, patNo);

        if(rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Patient not found.");
        }

        return rows.get(0);
    }

    public List<Map<String, Object>> getLocalities() {
        return jdbc.queryForList("""
            SELECT      B.brgy_code, B.brgy_name, C.city_code, C.city_name
            FROM        barangays B JOIN cities C
                                    ON B.city_code = C.city_code
            ORDER BY    C.city_name, B.brgy_name
            """);
    }

    private void validateText(String value, int maxLength, boolean required, String field) {
        if(required && (value == null || value.isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required.");
        }
        if(value != null && value.length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is too long.");
        }
    }

    private void validatePatient(PatientRequest patient) {
        validateText(patient.lastName(), 80, true, "Last name");
        validateText(patient.firstName(), 100, true, "First name");
        validateText(patient.middleName(), 80, false, "Middle name");
        validateText(patient.phone(), 30, false, "Phone");
        validateText(patient.address(), 200, true, "Address");
        validateText(patient.brgyCode(), 12, true, "Barangay code");

        if(patient.sex() == null || !List.of("Male", "Female", "Unknown").contains(patient.sex())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid sex.");
        }
        if(patient.birthDate() != null && patient.birthDate().isAfter(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid birth date.");
        }

        Integer barangayCount = jdbc.queryForObject("""
            SELECT  COUNT(*)
            FROM    barangays
            WHERE   brgy_code = ?
            """, Integer.class, patient.brgyCode());

        if(barangayCount == null || barangayCount == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid barangay.");
        }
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
            ORDER BY    P.last_name, P.first_name, P.pat_no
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
            SELECT  COUNT(P.pat_no) AS NumberOfPatients
            FROM    patients P
            WHERE   ? <= TIMESTAMPDIFF(YEAR, P.birth_date, CURRENT_DATE)
            AND     TIMESTAMPDIFF(YEAR, P.birth_date, CURRENT_DATE) <= ?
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

    // Dashboard
    public List<Map<String, Object>> getConfirmedCasesVsTotalByDisease() {
        return jdbc.queryForList("""
            SELECT      C.DISEASE AS Disease, COUNT(C.CASE_NO) AS TotalCases,
                        SUM(
                            CASE
                                WHEN C.CLASS = 'Confirmed' THEN 1
                                ELSE 0
                            END
                        ) AS ConfirmedCases
            FROM        CASES C
            GROUP BY    C.DISEASE
            ORDER BY    C.DISEASE
        """);
    }
}