package com.ccinfom.ccinfom_dbapp.repository;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.jdbc.core.BeanPropertyRowMapper;
import org.springframework.jdbc.core.namedparam.BeanPropertySqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.ccinfom.ccinfom_dbapp.model.FollowUpRecord;

@Repository
public class FollowUpRepository {
    private static final String SELECT = """
            SELECT u.case_no, u.visit_no, u.fac_no, f.fac_name AS facility_name, u.followup_at AS attempt_date,
                   u.method, u.contact, u.finding, u.next_date, u.staff, u.remarks
            FROM followups u JOIN facilities f ON f.fac_no = u.fac_no
            """;
    private static final BeanPropertyRowMapper<FollowUpRecord> MAPPER = BeanPropertyRowMapper.newInstance(FollowUpRecord.class);
    private final NamedParameterJdbcTemplate jdbc;

    public FollowUpRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<FollowUpRecord> findAll() {
        return jdbc.query(SELECT + " ORDER BY u.followup_at DESC, u.case_no, u.visit_no", Map.of(), MAPPER);
    }

    public List<FollowUpRecord> forCase(String caseNo) {
        return jdbc.query(SELECT + " WHERE u.case_no = :caseNo ORDER BY u.followup_at DESC, u.visit_no",
                Map.of("caseNo", caseNo), MAPPER);
    }

    public Optional<FollowUpRecord> find(String caseNo, int visitNo) {
        return jdbc.query(SELECT + " WHERE u.case_no = :caseNo AND u.visit_no = :visitNo",
                Map.of("caseNo", caseNo, "visitNo", visitNo), MAPPER).stream().findFirst();
    }

    // The service locks the parent case before allocating an activity number.
    public int nextVisitNo(String caseNo) {
        return jdbc.queryForObject("""
                SELECT COALESCE(MAX(visit_no), 0) + 1 FROM followups WHERE case_no = :caseNo
                """, Map.of("caseNo", caseNo), Integer.class);
    }

    public void insert(FollowUpRecord activity) {
        jdbc.update("""
                INSERT INTO followups (case_no, visit_no, fac_no, followup_at, method, contact,
                    finding, next_date, staff, remarks)
                VALUES (:caseNo, :visitNo, :facNo, :attemptDate, :method, :contact,
                    :finding, :nextDate, :staff, :remarks)
                """, new BeanPropertySqlParameterSource(activity));
    }

    public void update(FollowUpRecord activity) {
        jdbc.update("""
                UPDATE followups SET fac_no = :facNo, followup_at = :attemptDate, method = :method,
                    contact = :contact, finding = :finding, next_date = :nextDate, staff = :staff, remarks = :remarks
                WHERE case_no = :caseNo AND visit_no = :visitNo
                """, new BeanPropertySqlParameterSource(activity));
    }

    public void delete(String caseNo, int visitNo) {
        jdbc.update("DELETE FROM followups WHERE case_no = :caseNo AND visit_no = :visitNo",
                Map.of("caseNo", caseNo, "visitNo", visitNo));
    }
}
