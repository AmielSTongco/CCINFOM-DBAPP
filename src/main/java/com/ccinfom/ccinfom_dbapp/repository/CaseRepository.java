package com.ccinfom.ccinfom_dbapp.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.BeanPropertyRowMapper;
import org.springframework.jdbc.core.namedparam.BeanPropertySqlParameterSource;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.ccinfom.ccinfom_dbapp.model.CaseRecord;
import com.ccinfom.ccinfom_dbapp.model.CaseRequests.Search;
import com.ccinfom.ccinfom_dbapp.model.CoverageRow;

@Repository
public class CaseRepository {
    private static final String PATIENT_NAME_MATCH = """
            (LOWER(CONCAT_WS(' ', p.last_name, p.first_name, NULLIF(p.middle_name, ''))) LIKE :patientName
             OR LOWER(CONCAT_WS(' ', p.first_name, NULLIF(p.middle_name, ''), p.last_name)) LIKE :patientName
             OR LOWER(CONCAT_WS(' ', p.first_name, p.last_name)) LIKE :patientName)
            """;
    private static final String SELECT_CASE = """
            SELECT c.case_no, c.pat_no, c.fac_no, c.local_ref, c.disease, c.onset_date,
                   c.reported_at, c.class AS classification, c.class_date, c.status, c.outcome,
                   c.out_date, c.location_id, c.remarks,
                   CONCAT(p.last_name, ', ', CONCAT_WS(' ', p.first_name, NULLIF(p.middle_name, ''))) AS patient_name,
                   f.fac_name AS facility_name, l.address,
                   CONCAT(b.brgy_name, ', ', city.city_name) AS locality, b.brgy_code AS locality_code,
                   b.brgy_code AS barangay_code, b.brgy_name AS barangay_name,
                   city.city_code, city.city_name
            FROM cases c
            JOIN patients p ON p.pat_no = c.pat_no
            JOIN facilities f ON f.fac_no = c.fac_no
            JOIN locations l ON l.location_id = c.location_id
            JOIN barangays b ON b.brgy_code = l.brgy_code
            JOIN cities city ON city.city_code = b.city_code
            """;
    private static final BeanPropertyRowMapper<CaseRecord> CASE_MAPPER =
            BeanPropertyRowMapper.newInstance(CaseRecord.class);

    private final NamedParameterJdbcTemplate jdbc;

    public CaseRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<CaseRecord> search(Search filters) {
        StringBuilder sql = new StringBuilder(SELECT_CASE).append(" WHERE 1 = 1");
        MapSqlParameterSource params = new MapSqlParameterSource();
        if (hasText(filters.q())) {
            sql.append(" AND (LOWER(c.case_no) LIKE :q OR LOWER(c.pat_no) LIKE :q")
                    .append(" OR ").append(PATIENT_NAME_MATCH.replace(":patientName", ":qName"))
                    .append(" OR LOWER(c.fac_no) LIKE :q OR LOWER(f.fac_name) LIKE :q)");
            params.addValue("q", "%" + filters.q().trim().toLowerCase(java.util.Locale.ROOT) + "%");
            params.addValue("qName", namePattern(filters.q()));
        }
        equalFilter(sql, params, "c.case_no", "caseNo", filters.caseNo());
        equalFilter(sql, params, "c.pat_no", "patNo", filters.patNo());
        if (hasText(filters.name())) {
            sql.append(" AND ").append(PATIENT_NAME_MATCH);
            params.addValue("patientName", namePattern(filters.name()));
        }
        equalFilter(sql, params, "c.fac_no", "facNo", filters.facNo());
        equalFilter(sql, params, "c.disease", "disease", filters.disease());
        equalFilter(sql, params, "c.class", "classification", filters.classification());
        equalFilter(sql, params, "c.status", "status", filters.status());
        dateFilters(sql, params, filters.dateFrom(), filters.dateTo());
        sql.append(" ORDER BY c.reported_at DESC, c.case_no ASC");
        return jdbc.query(sql.toString(), params, CASE_MAPPER);
    }

    public Optional<CaseRecord> find(String caseNo) {
        return jdbc.query(SELECT_CASE + " WHERE c.case_no = :caseNo", Map.of("caseNo", caseNo), CASE_MAPPER)
                .stream().findFirst();
    }

    public boolean lockCase(String caseNo) {
        return !jdbc.queryForList("SELECT case_no FROM cases WHERE case_no = :caseNo FOR UPDATE",
                Map.of("caseNo", caseNo)).isEmpty();
    }

    public boolean lockPatient(String patNo) {
        return !jdbc.queryForList("SELECT pat_no FROM patients WHERE pat_no = :patNo FOR UPDATE",
                Map.of("patNo", patNo)).isEmpty();
    }

    public void lockEpisodes(String patNo, String disease) {
        jdbc.queryForList("SELECT case_no FROM cases WHERE pat_no = :patNo AND disease = :disease FOR UPDATE",
                Map.of("patNo", patNo, "disease", disease));
    }

    public Optional<Map<String, Object>> patient(String patNo) {
        return jdbc.query("""
                SELECT p.pat_no AS patNo, p.location_id AS locationId,
                       CONCAT(p.last_name, ', ', CONCAT_WS(' ', p.first_name, NULLIF(p.middle_name, ''))) AS patientName,
                       CONCAT(b.brgy_name, ', ', c.city_name) AS locality, l.address,
                       b.brgy_code AS barangay_code, b.brgy_name AS barangay_name,
                       c.city_code, c.city_name
                FROM patients p
                JOIN locations l ON l.location_id = p.location_id
                JOIN barangays b ON b.brgy_code = l.brgy_code
                JOIN cities c ON c.city_code = b.city_code
                WHERE p.pat_no = :patNo
                """, Map.of("patNo", patNo), (rs, row) -> Map.<String, Object>of(
                        "patNo", rs.getString("patNo"), "locationId", rs.getInt("locationId"),
                        "patientName", rs.getString("patientName"), "locality", rs.getString("locality"),
                        "address", rs.getString("address"), "barangayCode", rs.getString("barangay_code"),
                        "barangayName", rs.getString("barangay_name"), "cityCode", rs.getString("city_code"),
                        "cityName", rs.getString("city_name")))
                .stream().findFirst();
    }

    public List<Map<String, Object>> facilities() {
        return jdbc.query("SELECT fac_no, fac_name, fac_type FROM facilities ORDER BY fac_name, fac_no",
                Map.of(), (rs, row) -> Map.of("facNo", rs.getString("fac_no"),
                        "facName", rs.getString("fac_name"), "facType", rs.getString("fac_type")));
    }

    public List<Map<String, Object>> localities() {
        return jdbc.query("""
                SELECT b.brgy_code AS code, CONCAT(b.brgy_name, ', ', c.city_name) AS name
                FROM barangays b JOIN cities c ON c.city_code = b.city_code
                ORDER BY c.city_name, b.brgy_name, b.brgy_code
                """, Map.of(), (rs, row) -> Map.of("code", rs.getString("code"), "name", rs.getString("name")));
    }

    public boolean facilityExists(String facNo) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM facilities WHERE fac_no = :facNo",
                Map.of("facNo", facNo), Integer.class) > 0;
    }

    public boolean followUpFacilityExists(String facNo) {
        return jdbc.queryForObject("""
                SELECT COUNT(*) FROM facilities
                WHERE fac_no = :facNo AND fac_type IN ('Hospital', 'HealthCenter')
                """, Map.of("facNo", facNo), Integer.class) > 0;
    }

    public int copyEpisodeResidence(int locationId) {
        long nextId = jdbc.queryForObject("SELECT COALESCE(MAX(location_id), 0) FROM locations",
                Map.of(), Long.class) + 1;
        // Location ids are assigned manually; the primary key guards concurrent allocations.
        for (int attempt = 0; attempt < 10 && nextId <= Integer.MAX_VALUE; attempt++, nextId++) {
            try {
                int inserted = jdbc.update("""
                        INSERT INTO locations (location_id, address, brgy_code)
                        SELECT :newId, address, brgy_code FROM locations WHERE location_id = :locationId
                        """, Map.of("newId", nextId, "locationId", locationId));
                if (inserted == 0) {
                    throw new IllegalArgumentException("Episode residence not found.");
                }
                return (int) nextId;
            } catch (DuplicateKeyException exception) {
                // Retry with the next id when another registration reserved this one first.
            }
        }
        throw new IllegalArgumentException("Unable to reserve an episode residence. Please retry registration.");
    }

    public boolean notificationExists(String facNo, String localRef) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM cases WHERE fac_no = :facNo AND local_ref = :localRef",
                Map.of("facNo", facNo, "localRef", localRef), Integer.class) > 0;
    }

    public void insert(CaseRecord record) {
        jdbc.update("""
                INSERT INTO cases (case_no, pat_no, fac_no, local_ref, disease, onset_date, reported_at,
                    class, class_date, status, outcome, out_date, location_id, remarks)
                VALUES (:caseNo, :patNo, :facNo, :localRef, :disease, :onsetDate, :reportedAt,
                    :classification, :classDate, :status, :outcome, :outDate, :locationId, :remarks)
                """, new BeanPropertySqlParameterSource(record));
    }

    public void updateReview(CaseRecord record) {
        jdbc.update("""
                UPDATE cases SET class = :classification, class_date = :classDate, status = :status,
                    outcome = :outcome, out_date = :outDate, onset_date = :onsetDate, remarks = :remarks
                WHERE case_no = :caseNo
                """, new BeanPropertySqlParameterSource(record));
    }

    // The dependency check and delete happen in one statement; foreign keys remain the final guard.
    public int deleteIfUnreferenced(String caseNo) {
        return jdbc.update("""
                DELETE FROM cases WHERE case_no = :caseNo
                    AND NOT EXISTS (SELECT 1 FROM followups f WHERE f.case_no = :caseNo)
                    AND NOT EXISTS (SELECT 1 FROM labtests t WHERE t.case_no = :caseNo)
                    AND NOT EXISTS (SELECT 1 FROM admissions a WHERE a.case_no = :caseNo)
                """, Map.of("caseNo", caseNo));
    }

    public Map<String, Long> followUpCounts() {
        return jdbc.queryForObject("""
                SELECT COUNT(CASE WHEN activity_count = 0 THEN 1 END) AS zero_count,
                       COUNT(CASE WHEN activity_count = 1 THEN 1 END) AS one_count,
                       COUNT(CASE WHEN activity_count = 2 THEN 1 END) AS two_count,
                       COUNT(CASE WHEN activity_count >= 3 THEN 1 END) AS three_plus_count
                FROM (
                    SELECT c.case_no, COUNT(f.visit_no) AS activity_count
                    FROM cases c
                    LEFT JOIN followups f ON f.case_no = c.case_no
                    GROUP BY c.case_no
                ) case_counts
                """, Map.of(), (rs, row) -> Map.of(
                        "zero", rs.getLong("zero_count"),
                        "one", rs.getLong("one_count"),
                        "two", rs.getLong("two_count"),
                        "threePlus", rs.getLong("three_plus_count")));
    }

    public List<CoverageRow> coverage(LocalDate from, LocalDate to, String disease, String status,
            String locality, int minCount) {
        StringBuilder sql = new StringBuilder("""
                SELECT c.case_no, c.pat_no, c.disease, c.fac_no, f.fac_name,
                       COUNT(u.visit_no) AS activity_count, MAX(u.followup_at) AS latest_activity
                FROM cases c
                JOIN facilities f ON f.fac_no = c.fac_no
                JOIN locations l ON l.location_id = c.location_id
                LEFT JOIN followups u ON u.case_no = c.case_no
                WHERE 1 = 1
                """);
        MapSqlParameterSource params = new MapSqlParameterSource("minCount", minCount);
        dateFilters(sql, params, from, to);
        equalFilter(sql, params, "c.disease", "disease", disease);
        equalFilter(sql, params, "c.status", "status", status);
        equalFilter(sql, params, "l.brgy_code", "locality", locality);
        sql.append("""
                 GROUP BY c.case_no, c.pat_no, c.disease, c.fac_no, f.fac_name
                 HAVING COUNT(u.visit_no) >= :minCount
                 ORDER BY activity_count ASC, c.case_no ASC
                """);
        // One SELECT supplies the database snapshot; activity dates are intentionally unrestricted.
        return jdbc.query(sql.toString(), params, (rs, row) -> new CoverageRow(rs.getString("case_no"),
                rs.getString("pat_no"), rs.getString("disease"), rs.getString("fac_no"), rs.getString("fac_name"),
                rs.getLong("activity_count"), timestamp(rs, "latest_activity")));
    }

    private static java.time.LocalDateTime timestamp(ResultSet rs, String column) throws SQLException {
        return rs.getTimestamp(column) == null ? null : rs.getTimestamp(column).toLocalDateTime();
    }

    private static void dateFilters(StringBuilder sql, MapSqlParameterSource params, LocalDate from, LocalDate to) {
        if (from != null) {
            sql.append(" AND c.reported_at >= :dateFrom");
            params.addValue("dateFrom", from.atStartOfDay());
        }
        if (to != null) {
            sql.append(" AND c.reported_at < :dateToExclusive");
            params.addValue("dateToExclusive", to.plusDays(1).atStartOfDay());
        }
    }

    private static void equalFilter(StringBuilder sql, MapSqlParameterSource params,
            String column, String name, String value) {
        if (hasText(value)) {
            sql.append(" AND ").append(column).append(" = :").append(name);
            params.addValue(name, value.trim());
        }
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String namePattern(String value) {
        return "%" + value.replace(',', ' ').trim().replaceAll("\\s+", " ")
                .toLowerCase(java.util.Locale.ROOT) + "%";
    }
}
