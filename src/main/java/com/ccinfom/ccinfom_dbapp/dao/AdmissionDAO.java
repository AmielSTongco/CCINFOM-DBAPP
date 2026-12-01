package com.ccinfom.ccinfom_dbapp.dao;

import com.ccinfom.ccinfom_dbapp.model.Admission;
import com.ccinfom.ccinfom_dbapp.model.AdmissionId;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

@Repository
public class AdmissionDAO {

    private final JdbcTemplate jdbc;

    public AdmissionDAO(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Retrieve all admissions
    public List<Admission> findAll() {
        String sql = """
            SELECT case_no, adm_no, hosp_no, hosp_ref,
                   admitted_at, discharge_at, ward, adm_stat, remarks
            FROM admissions
            ORDER BY case_no, adm_no
            """;

        return jdbc.query(sql, (rs, rowNum) -> mapAdmission(rs));
    }

    // Retrieve one admission using its composite primary key
    public Optional<Admission> findById(Integer admNo, String caseNo) {
        String sql = """
            SELECT case_no, adm_no, hosp_no, hosp_ref,
                   admitted_at, discharge_at, ward, adm_stat, remarks
            FROM admissions
            WHERE case_no = ? AND adm_no = ?
            """;

        List<Admission> results = jdbc.query(sql, (rs, rowNum) -> mapAdmission(rs), caseNo, admNo);

        return results.stream().findFirst();
    }

    // Retrieve all admissions belonging to one case
    public List<Admission> findByCaseNo(String caseNo) {
        String sql = """
            SELECT case_no, adm_no, hosp_no, hosp_ref,
                admitted_at, discharge_at, ward, adm_stat, remarks
            FROM admissions
            WHERE case_no = ?
            ORDER BY admitted_at ASC
            """;

        return jdbc.query(sql, (rs, rowNum) -> mapAdmission(rs), caseNo);
    }

    // Check whether an admission already exists
    public boolean existsById(Integer admNo, String caseNo) {
        String sql = """
            SELECT COUNT(*)
            FROM admissions
            WHERE case_no = ? AND adm_no = ?
            """;

        Integer count = jdbc.queryForObject(
            sql,
            Integer.class,
            caseNo,
            admNo
        );

        return count != null && count > 0;
    }

    // Insert a new admission
    public void insert(Admission admission) {
        String sql = """
            INSERT INTO admissions
                (case_no, adm_no, hosp_no, hosp_ref,
                 admitted_at, discharge_at, ward, adm_stat, remarks)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """;

        jdbc.update(sql, admission.getId().getCaseNo(), admission.getId().getAdmNo(), admission.getHospNo(), admission.getHospRef(), toTimestamp(admission.getAdmittedAt()), toTimestamp(admission.getDischargeAt()), admission.getWard(), admission.getAdmStat(), admission.getRemarks());
    }

    // Update an existing admission
    public void update(Admission admission) {
        String sql = """
            UPDATE admissions
            SET hosp_no = ?,
                hosp_ref = ?,
                admitted_at = ?,
                discharge_at = ?,
                ward = ?,
                adm_stat = ?,
                remarks = ?
            WHERE case_no = ? AND adm_no = ?
            """;

        jdbc.update(sql, admission.getHospNo(), admission.getHospRef(), toTimestamp(admission.getAdmittedAt()), toTimestamp(admission.getDischargeAt()), admission.getWard(), admission.getAdmStat(), admission.getRemarks(), admission.getId().getCaseNo(), admission.getId().getAdmNo());
    }

    // Delete an admission
    public void delete(Integer admNo, String caseNo) {
        String sql = """
            DELETE FROM admissions
            WHERE case_no = ? AND adm_no = ?
            """;

        jdbc.update(sql, caseNo, admNo);
    }

    // Synchronize a deceased admission with its corresponding case
    public void updateCaseDeath(String caseNo, java.time.LocalDateTime deathDate) {

        String sql = """
            UPDATE cases
            SET outcome = 'Died',
                out_date = ?
            WHERE case_no = ?
            """;

        int rowsAffected = jdbc.update(sql, java.sql.Date.valueOf(deathDate.toLocalDate()), caseNo);

        if (rowsAffected != 1) {
            throw new RuntimeException("Unable to update the case death outcome.");
        }
    }

    // Convert a database row into an Admission object
    private Admission mapAdmission(java.sql.ResultSet rs) throws java.sql.SQLException {

        Admission admission = new Admission();
        AdmissionId id = new AdmissionId(rs.getInt("adm_no"), rs.getString("case_no"));

        admission.setId(id);
        admission.setHospNo(rs.getString("hosp_no"));
        admission.setHospRef(rs.getString("hosp_ref"));

        Timestamp admittedAt = rs.getTimestamp("admitted_at");
        admission.setAdmittedAt(admittedAt != null ? admittedAt.toLocalDateTime() : null);

        Timestamp dischargeAt = rs.getTimestamp("discharge_at");
        admission.setDischargeAt(dischargeAt != null ? dischargeAt.toLocalDateTime() : null);
        admission.setWard(rs.getString("ward"));
        admission.setAdmStat(rs.getString("adm_stat"));
        admission.setRemarks(rs.getString("remarks"));

        return admission;
    }

    // Convert LocalDateTime to SQL Timestamp
    private Timestamp toTimestamp(java.time.LocalDateTime dateTime) {
        return dateTime != null ? Timestamp.valueOf(dateTime) : null;
    }
}