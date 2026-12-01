package com.ccinfom.ccinfom_dbapp.dao;

import com.ccinfom.ccinfom_dbapp.model.LabTest;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

@Repository
public class LabTestDAO {
    private final JdbcTemplate jdbc;

    public LabTestDAO(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Retrieve all laboratory tests
    public List<LabTest> findAll() {
        String sql = """
            SELECT case_no, test_no, lab_no, lab_ref, invest_id,
                   specimen, taken_at, received_at, result, result_at, remarks
            FROM labtests
            ORDER BY case_no, test_no
            """;

        return jdbc.query(sql, (rs, rowNum) -> {
            LabTest labTest = new LabTest();

            labTest.setCaseNo(rs.getString("case_no"));
            labTest.setTestNo(rs.getInt("test_no"));
            labTest.setLabNo(rs.getString("lab_no"));
            labTest.setLabRef(rs.getString("lab_ref"));
            labTest.setInvestId(rs.getInt("invest_id"));
            labTest.setSpecimen(rs.getString("specimen"));

            Timestamp takenAt = rs.getTimestamp("taken_at");
            labTest.setTakenAt(takenAt != null ? takenAt.toLocalDateTime() : null);

            Timestamp receivedAt = rs.getTimestamp("received_at");
            labTest.setReceivedAt(receivedAt != null ? receivedAt.toLocalDateTime() : null);
            labTest.setResult(rs.getString("result"));

            Timestamp resultAt = rs.getTimestamp("result_at");
            labTest.setResultAt(resultAt != null ? resultAt.toLocalDateTime() : null);
            labTest.setRemarks(rs.getString("remarks"));
            return labTest;
        });
    }

    // Retrieve one laboratory test using its composite primary key
    public Optional<LabTest> findById(String caseNo, Integer testNo) {
        String sql = """
            SELECT case_no, test_no, lab_no, lab_ref, invest_id,
                   specimen, taken_at, received_at, result, result_at, remarks
            FROM labtests
            WHERE case_no = ? AND test_no = ?
            """;

        List<LabTest> results = jdbc.query(sql, (rs, rowNum) -> {
            LabTest labTest = new LabTest();

            labTest.setCaseNo(rs.getString("case_no"));
            labTest.setTestNo(rs.getInt("test_no"));
            labTest.setLabNo(rs.getString("lab_no"));
            labTest.setLabRef(rs.getString("lab_ref"));
            labTest.setInvestId(rs.getInt("invest_id"));
            labTest.setSpecimen(rs.getString("specimen"));

            Timestamp takenAt = rs.getTimestamp("taken_at");
            labTest.setTakenAt(takenAt != null ? takenAt.toLocalDateTime() : null);

            Timestamp receivedAt = rs.getTimestamp("received_at");
            labTest.setReceivedAt(receivedAt != null ? receivedAt.toLocalDateTime() : null);
            labTest.setResult(rs.getString("result"));

            Timestamp resultAt = rs.getTimestamp("result_at");
            labTest.setResultAt(resultAt != null ? resultAt.toLocalDateTime() : null);
            labTest.setRemarks(rs.getString("remarks"));
            return labTest;
        }, caseNo, testNo);

        return results.stream().findFirst();
    }

    // Check whether the composite primary key already exists
    public boolean existsById(String caseNo, Integer testNo) {
        String sql = """
            SELECT COUNT(*)
            FROM labtests
            WHERE case_no = ? AND test_no = ?
            """;

        Integer count = jdbc.queryForObject(sql, Integer.class, caseNo, testNo);
        return count != null && count > 0;
    }

    // Insert a new laboratory test
    public void insert(LabTest labTest) {
        String sql = """
            INSERT INTO labtests
                (case_no, test_no, lab_no, lab_ref, invest_id,
                 specimen, taken_at, received_at, result, result_at, remarks)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """;

        jdbc.update(sql, labTest.getCaseNo(), labTest.getTestNo(), labTest.getLabNo(), labTest.getLabRef(), labTest.getInvestId(), labTest.getSpecimen(), labTest.getTakenAt(), labTest.getReceivedAt(), labTest.getResult(), labTest.getResultAt(), labTest.getRemarks());
    }

    // Update an existing laboratory test
    public void update(LabTest labTest) {
        String sql = """
            UPDATE labtests
            SET lab_no = ?,
                lab_ref = ?,
                invest_id = ?,
                specimen = ?,
                taken_at = ?,
                received_at = ?,
                result = ?,
                result_at = ?,
                remarks = ?
            WHERE case_no = ? AND test_no = ?
            """;

        jdbc.update(sql, labTest.getLabNo(), labTest.getLabRef(), labTest.getInvestId(), labTest.getSpecimen(), labTest.getTakenAt(), labTest.getReceivedAt(), labTest.getResult(), labTest.getResultAt(), labTest.getRemarks(), labTest.getCaseNo(), labTest.getTestNo());
    }

    // Delete a laboratory test
    public void delete(String caseNo, Integer testNo) {
        String sql = """
            DELETE FROM labtests
            WHERE case_no = ? AND test_no = ?
            """;

        jdbc.update(sql, caseNo, testNo);
    }
}