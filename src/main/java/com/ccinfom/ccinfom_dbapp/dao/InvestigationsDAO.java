package com.ccinfom.ccinfom_dbapp.dao;

import com.ccinfom.ccinfom_dbapp.model.Investigations;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class InvestigationsDAO {
    private final JdbcTemplate jdbc;

    public InvestigationsDAO(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Retrieve all investigation types
    public List<Investigations> findAll() {
        String sql = """
            SELECT invest_id, invest_name
            FROM investigations
            ORDER BY invest_id
            """;

        return jdbc.query(sql, (rs, rowNum) -> {
            Investigations investigation = new Investigations();
            investigation.setInvestId(rs.getInt("invest_id"));
            investigation.setInvestName(rs.getString("invest_name"));
            return investigation;
        });
    }

    // Retrieve one investigation type using its ID
    public Optional<Investigations> findById(Integer investId) {
        String sql = """
            SELECT invest_id, invest_name
            FROM investigations
            WHERE invest_id = ?
            """;

        List<Investigations> results = jdbc.query(
            sql,
            (rs, rowNum) -> {
                Investigations investigation = new Investigations();
                investigation.setInvestId(rs.getInt("invest_id"));
                investigation.setInvestName(rs.getString("invest_name"));
                return investigation;
            },
            investId
        );

        return results.stream().findFirst();
    }
}