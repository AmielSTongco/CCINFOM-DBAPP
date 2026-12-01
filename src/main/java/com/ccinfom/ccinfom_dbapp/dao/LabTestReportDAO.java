package com.ccinfom.ccinfom_dbapp.dao;

import com.ccinfom.ccinfom_dbapp.dto.LabTestReportDTO;
import com.ccinfom.ccinfom_dbapp.dto.LabTestReportResponseDTO;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Repository
public class LabTestReportDAO {
    private final JdbcTemplate jdbc;

    public LabTestReportDAO(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public LabTestReportResponseDTO generateReport(LocalDate dateFrom, LocalDate dateTo, String labNo, String disease, String specimen, String result, Long minInvestigationCount) {
        StringBuilder baseSql = new StringBuilder("""
            SELECT
                f.fac_name AS lab_name,
                lt.lab_no,
                lab.lab_lic AS lab_reference,
                lt.case_no,
                c.disease,
                lt.specimen,
                lt.result
            FROM labtests lt
            INNER JOIN cases c
                ON lt.case_no = c.case_no
            INNER JOIN laboratories lab
                ON lt.lab_no = lab.lab_no
            INNER JOIN facilities f
                ON lab.lab_no = f.fac_no
            WHERE 1 = 1
            """);

        List<Object> params = new ArrayList<>();

        if (dateFrom != null) {
            baseSql.append(" AND lt.received_at >= ?");
            params.add(dateFrom.atStartOfDay());
        }

        if (dateTo != null) {
            baseSql.append(" AND lt.received_at < ?");
            params.add(dateTo.plusDays(1).atStartOfDay());
        }

        if (labNo != null && !labNo.isBlank()) {
            baseSql.append(" AND lt.lab_no = ?");
            params.add(labNo);
        }

        if (disease != null && !disease.isBlank()) {
            baseSql.append(" AND c.disease = ?");
            params.add(disease);
        }

        if (specimen != null && !specimen.isBlank()) {
            baseSql.append(" AND lt.specimen = ?");
            params.add(specimen);
        }

        if (result != null && !result.isBlank()) {
            baseSql.append(" AND lt.result = ?");
            params.add(result);
        }

        long minimum = minInvestigationCount != null ? minInvestigationCount : 1L;

        String cte = """
            WITH filtered AS (
            """ + baseSql + """
            ),
            eligible_groups AS (
                SELECT
                    lab_name,
                    lab_no,
                    lab_reference,
                    disease,
                    specimen,
                    result
                FROM filtered
                GROUP BY
                    lab_name,
                    lab_no,
                    lab_reference,
                    disease,
                    specimen,
                    result
                HAVING COUNT(*) >= ?
            )
            """;

        String reportSql = cte + """
            SELECT
                f.lab_name,
                f.lab_no,
                f.lab_reference,
                f.disease,
                f.specimen,
                f.result,
                COUNT(*) AS investigation_count,
                COUNT(DISTINCT f.case_no) AS distinct_cases
            FROM filtered f
            INNER JOIN eligible_groups g
                ON f.lab_name = g.lab_name
                AND f.lab_no = g.lab_no
                AND f.lab_reference = g.lab_reference
                AND f.disease = g.disease
                AND f.specimen = g.specimen
                AND f.result = g.result
            GROUP BY
                f.lab_name,
                f.lab_no,
                f.lab_reference,
                f.disease,
                f.specimen,
                f.result
            ORDER BY
                f.lab_name,
                f.lab_reference,
                f.disease,
                f.specimen,
                f.result
            """;

        List<Object> reportParams = new ArrayList<>(params);
        reportParams.add(minimum);

        List<LabTestReportDTO> reports = jdbc.query(
            reportSql,
            (rs, rowNum) -> {
                LabTestReportDTO report = new LabTestReportDTO();
                report.setLabName(rs.getString("lab_name"));
                report.setLabNo(rs.getString("lab_no"));
                report.setLabReference(rs.getString("lab_reference"));
                report.setDisease(rs.getString("disease"));
                report.setSpecimen(rs.getString("specimen"));
                report.setResult(rs.getString("result"));
                report.setInvestigationCount(rs.getLong("investigation_count"));
                report.setDistinctCases(rs.getLong("distinct_cases"));
                return report;
            },
            reportParams.toArray()
        );

        String summarySql = cte + """
            SELECT COUNT(DISTINCT f.case_no)
            FROM filtered f
            INNER JOIN eligible_groups g
                ON f.lab_name = g.lab_name
                AND f.lab_no = g.lab_no
                AND f.lab_reference = g.lab_reference
                AND f.disease = g.disease
                AND f.specimen = g.specimen
                AND f.result = g.result
            """;

        List<Object> summaryParams = new ArrayList<>(params);
        summaryParams.add(minimum);

        Long totalDistinctCases = jdbc.queryForObject(summarySql, Long.class, summaryParams.toArray());
        return new LabTestReportResponseDTO(reports,totalDistinctCases != null ? totalDistinctCases : 0L);
    }
}