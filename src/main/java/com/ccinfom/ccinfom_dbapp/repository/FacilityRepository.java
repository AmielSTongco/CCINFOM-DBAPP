package com.ccinfom.ccinfom_dbapp.repository;

import java.sql.Date;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import com.ccinfom.ccinfom_dbapp.model.Facility;

@Repository
public class FacilityRepository {

    private final JdbcTemplate jdbc;

    public FacilityRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    //general inputs + location details
    private RowMapper<Facility> facilityRowMapper() {
        return (rs, rowNum) -> {
            Facility f = new Facility();
            f.setFacNo(rs.getString("fac_no"));
            f.setFacName(rs.getString("fac_name"));
            f.setFacType(rs.getString("fac_type"));
            f.setOwner(rs.getString("owner"));
            f.setLocationId(rs.getInt("location_id"));
            f.setContact(rs.getString("contact"));
            f.setPhone(rs.getString("phone"));
            Date regDate = rs.getDate("reg_date");
            f.setRegDate(regDate != null ? regDate.toLocalDate() : null);
            f.setFacStat(rs.getString("fac_stat"));
            f.setLocality(rs.getString("locality"));
            f.setBedCount(rs.getString("bed_count"));
            f.setCatchPop(rs.getString("catch_pop"));
            return f;
        };
    }

    //general inputs + location details + specialized deets
    private RowMapper<Facility> facilityDetailRowMapper() {
        RowMapper<Facility> base = facilityRowMapper();
        return (rs, rowNum) -> {
            Facility f = base.mapRow(rs, rowNum);
            f.setBedCount(rs.getString("bed_count"));
            f.setEmergSvc(rs.getString("emerg_svc"));
            f.setCatchPop(rs.getString("catch_pop"));
            f.setRhuNo(rs.getString("rhu_no"));
            f.setLabLic(rs.getString("lab_lic"));
            f.setBiosafe(rs.getString("biosafe"));
            return f;
        };
    }

    //SQL QUERIES
    public List<Facility> getAllFacilities(String facType, String owner, String locality, String facStat) {
        return jdbc.query("""
            SELECT      F.fac_no,
                        F.fac_name,
                        F.fac_type,
                        F.owner,
                        F.location_id,
                        F.contact,
                        F.phone,
                        F.reg_date,
                        F.fac_stat,
                        C.city_name AS locality,
                        H.bed_count,
                        HC.catch_pop
            FROM        facilities F
                        LEFT JOIN locations L ON F.location_id = L.location_id
                        LEFT JOIN barangays B ON L.brgy_code = B.brgy_code
                        LEFT JOIN cities C    ON B.city_code = C.city_code
                        LEFT JOIN hospitals H ON H.hosp_no = F.fac_no
                        LEFT JOIN healthcenters HC ON HC.hc_no = F.fac_no
            WHERE       (? IS NULL OR F.fac_type = ?)
            AND         (? IS NULL OR F.owner = ?)
            AND         (? IS NULL OR C.city_name = ? OR C.city_code = ?)
            AND         (? IS NULL OR F.fac_stat = ?)
            ORDER BY    F.fac_name, F.fac_no
            """, facilityRowMapper(),
            facType, facType, owner, owner, locality, locality, locality, facStat, facStat);
    }

    public Facility getFacilityByNo(String facNo) {
        List<Facility> results = jdbc.query("""
            SELECT  F.fac_no,
                    F.fac_name,
                    F.fac_type,
                    F.owner,
                    F.location_id,
                    F.contact,
                    F.phone,
                    F.reg_date,
                    F.fac_stat,
                    C.city_name AS locality,
                    H.bed_count,
                    H.emerg_svc,
                    HC.catch_pop,
                    HC.rhu_no,
                    LB.lab_lic,
                    LB.biosafe
                    FROM    facilities F        LEFT JOIN locations L
                                                ON F.location_id = L.location_id
                                                LEFT JOIN barangays B
                                                ON L.brgy_code = B.brgy_code
                                                LEFT JOIN cities C
                                                ON B.city_code = C.city_code
                                                LEFT JOIN hospitals H
                                                ON H.hosp_no = F.fac_no
                                                LEFT JOIN healthcenters HC
                                                ON HC.hc_no = F.fac_no
                                                LEFT JOIN laboratories LB
                                                ON LB.lab_no = F.fac_no
            WHERE   F.fac_no = ?
            """, facilityDetailRowMapper(), facNo);

        return results.isEmpty() ? null : results.get(0);
    }

    public boolean facilityExists(String facNo) {
        Integer count = jdbc.queryForObject(
            "SELECT COUNT(*) FROM facilities WHERE fac_no = ?",
            Integer.class,
            facNo);
        return count != null && count > 0;
    }

    public boolean locationExists(int locationId) {
        Integer count = jdbc.queryForObject(
            "SELECT COUNT(*) FROM locations WHERE location_id = ?",
            Integer.class,
            locationId);
        return count != null && count > 0;
    }

    public List<Map<String, Object>> getFacilityLocationOptions() {
        return jdbc.queryForList("""
            SELECT      L.location_id AS LocationId,
                        L.address AS Address,
                        B.brgy_name AS Barangay,
                        C.city_name AS Locality
            FROM        locations L     JOIN barangays B
                                        ON B.brgy_code = L.brgy_code
                                        JOIN cities C
                                        ON C.city_code = B.city_code
            ORDER BY    C.city_name, B.brgy_name, L.address, L.location_id
            """);
    }

    public boolean lockFacilityByNo(String facNo) {
        List<String> results = jdbc.query(
            "SELECT fac_no FROM facilities WHERE fac_no = ? FOR UPDATE",
            (rs, rowNum) -> rs.getString("fac_no"),
            facNo);
        return !results.isEmpty();
    }

    public void create(Facility f) {
        jdbc.update("""
            INSERT INTO facilities
                (fac_no, fac_name, fac_type, owner, location_id, contact, phone, reg_date, fac_stat)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            f.getFacNo(),
            f.getFacName(),
            f.getFacType(),
            f.getOwner(),
            f.getLocationId(),
            f.getContact(),
            f.getPhone(),
            f.getRegDate() != null ? Date.valueOf(f.getRegDate()) : null,
            f.getFacStat());

        saveTypeDetails(f);
    }

    public void update(String facNo, Facility f) {
        jdbc.update("""
            UPDATE facilities
            SET     fac_name = ?,
                    fac_type = ?,
                    owner = ?,
                    location_id = ?,
                    contact = ?,
                    phone = ?,
                    reg_date = ?,
                    fac_stat = ?
            WHERE   fac_no = ?
            """,
            f.getFacName(),
            f.getFacType(),
            f.getOwner(),
            f.getLocationId(),
            f.getContact(),
            f.getPhone(),
            Date.valueOf(f.getRegDate()),
            f.getFacStat(),
            facNo);

        saveTypeDetails(f);
    }

    public List<String> getFacilityDependencies(String facNo) {
        List<String> dependencies = new ArrayList<>();

        if (hasReferences("SELECT COUNT(*) FROM cases WHERE fac_no = ?", facNo)) {
            dependencies.add("case reports");
        }
        if (hasReferences("SELECT COUNT(*) FROM followups WHERE fac_no = ?", facNo)) {
            dependencies.add("follow-ups");
        }
        if (hasReferences("SELECT COUNT(*) FROM admissions WHERE hosp_no = ?", facNo)) {
            dependencies.add("admissions");
        }
        if (hasReferences("SELECT COUNT(*) FROM labtests WHERE lab_no = ?", facNo)) {
            dependencies.add("laboratory tests");
        }

        return dependencies;
    }

    public void deleteTypeDetails(String facNo) {
        jdbc.update("DELETE FROM hospitals WHERE hosp_no = ?", facNo);
        jdbc.update("DELETE FROM healthcenters WHERE hc_no = ?", facNo);
        jdbc.update("DELETE FROM laboratories WHERE lab_no = ?", facNo);
    }

    public void delete(String facNo) {
        deleteTypeDetails(facNo);
        jdbc.update("DELETE FROM facilities WHERE fac_no = ?", facNo);
    }

    private boolean hasReferences(String sql, String facNo) {
        Integer count = jdbc.queryForObject(sql, Integer.class, facNo);
        return count != null && count > 0;
    }

    private void saveTypeDetails(Facility f) {
        switch(f.getFacType())
        {
            case "Hospital" -> jdbc.update("""
                INSERT INTO hospitals (hosp_no, bed_count, emerg_svc)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    bed_count = VALUES(bed_count),
                    emerg_svc = VALUES(emerg_svc)
                """,
                f.getFacNo(),
                toNullableLong(f.getBedCount()),
                f.getEmergSvc());

            case "HealthCenter" -> jdbc.update("""
                INSERT INTO healthcenters (hc_no, catch_pop, rhu_no)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    catch_pop = VALUES(catch_pop),
                    rhu_no = VALUES(rhu_no)
                """,
                f.getFacNo(),
                toNullableLong(f.getCatchPop()),
                f.getRhuNo());

            case "Laboratory" -> jdbc.update("""
                INSERT INTO laboratories (lab_no, lab_lic, biosafe)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    lab_lic = VALUES(lab_lic),
                    biosafe = VALUES(biosafe)
                """,
                f.getFacNo(),
                f.getLabLic(),
                f.getBiosafe());

            default -> throw new IllegalArgumentException("Invalid facility type.");
        }
    }

    private Long toNullableLong(String value) {
        return value == null || value.isBlank() ? null : Long.valueOf(value);
    }

    public List<Map<String, Object>> getFacilitySummaryByType() {
        return jdbc.queryForList("""
            SELECT      F.fac_type,
                        COUNT(F.fac_no) AS TotalFacilities,
                        SUM(CASE WHEN F.fac_stat = 'Active' THEN 1 ELSE 0 END) AS ActiveCount,
                        SUM(CASE WHEN F.fac_stat = 'Suspended' THEN 1 ELSE 0 END) AS SuspendedCount,
                        SUM(CASE WHEN F.fac_stat = 'Closed' THEN 1 ELSE 0 END) AS ClosedCount
            FROM        facilities F
            GROUP BY    F.fac_type
            ORDER BY    F.fac_type
            """);
    }

    public List<Map<String, Object>> getFacilityStatusCounts() {
        return jdbc.queryForList("""
            SELECT      F.fac_stat,
                        COUNT(F.fac_no) AS FacilityCount
            FROM        facilities F
            GROUP BY    F.fac_stat
            ORDER BY    FacilityCount DESC
            """);
    }

    // KPI
    public long getTotalFacilityCount() {
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM facilities", Long.class);
        return count != null ? count : 0L;
    }

    public long getTotalBedCapacity() {
        Long totalBeds = jdbc.queryForObject(
            "SELECT COALESCE(SUM(bed_count), 0) FROM hospitals", Long.class
        );
        return totalBeds != null ? totalBeds : 0L;
    }

    public long getTotalCatchmentPopulation() {
        Long totalCatchPop = jdbc.queryForObject(
            "SELECT COALESCE(SUM(catch_pop), 0) FROM healthcenters", Long.class
        );
        return totalCatchPop != null ? totalCatchPop : 0L;
    }

    // MAP
    public List<Map<String, Object>> getFacilityCountByCity() {
        return jdbc.queryForList("""
            SELECT      c.city_code,
                        c.city_name,
                        COUNT(f.fac_no) AS FacilityCount
            FROM        facilities f    JOIN    locations l
                                        ON      f.location_id = l.location_id
                                        JOIN    barangays b
                                        ON      l.brgy_code = b.brgy_code
                                        JOIN    cities c
                                        ON      c.city_code = b.city_code
            GROUP BY    c.city_code, c.city_name
            """);
    }

    // REPORT
    public List<Map<String, Object>> getReportingFacilityActivity(LocalDate startDate, LocalDate endDate, String facType,
                                                                  String owner, String locality, String disease, String search) {
        String likeSearch = (search == null || search.isBlank()) ? null : "%" + search.trim().toLowerCase() + "%";

        return jdbc.queryForList("""
            SELECT      F.fac_no                      AS facNo,
                        F.fac_name                    AS facName,
                        F.fac_type                    AS facType,
                        F.owner                       AS owner,
                        COALESCE(C.city_name, '')     AS locality,
                        COUNT(CR.case_no)             AS reportedCases,
                        COUNT(DISTINCT CR.pat_no)     AS distinctPatients
            FROM        facilities F        LEFT JOIN   cases CR
                                            ON          CR.fac_no = F.fac_no
                                            AND         (? IS NULL OR ? <= DATE(CR.reported_at))
                                            AND         (? IS NULL OR DATE(CR.reported_at) <= ?)
                                            AND         (? IS NULL OR CR.disease = ?)
                                            LEFT JOIN   locations L
                                            ON          F.location_id = L.location_id
                                            LEFT JOIN   barangays B
                                            ON          L.brgy_code = B.brgy_code
                                            LEFT JOIN   cities C
                                            ON          B.city_code = C.city_code
                                            AND         (? IS NULL OR C.city_name = ? OR C.city_code = ?)
            WHERE       F.fac_type IN ('Hospital', 'HealthCenter')
            AND         (? IS NULL OR F.fac_type = ?)
            AND         (? IS NULL OR F.owner = ?)
            AND         (
                            ? IS NULL
                            OR LOWER(F.fac_no) LIKE ?
                            OR LOWER(F.fac_name) LIKE ?
                        )
            GROUP BY    F.fac_no, F.fac_name, F.fac_type, F.owner, C.city_name
            ORDER BY    F.fac_name ASC, F.fac_no ASC
            """,
            startDate, startDate,
            endDate, endDate,
            disease, disease,
            locality, locality, locality,
            facType, facType,
            owner, owner,
            likeSearch, likeSearch, likeSearch
        );
    }
}