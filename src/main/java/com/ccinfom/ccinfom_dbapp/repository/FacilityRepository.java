package com.ccinfom.ccinfom_dbapp.repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import com.ccinfom.ccinfom_dbapp.model.Facility;
import com.ccinfom.ccinfom_dbapp.model.HealthCenter;
import com.ccinfom.ccinfom_dbapp.model.Hospital;
import com.ccinfom.ccinfom_dbapp.model.Laboratory;

public class FacilityRepository {

    // classes that represents each row for summaries, dependency, and report
    public static class FacilitySummaryRow {
        private String facNo;
        private String facName;
        private String facType;
        private String owner;
        private String locality;
        private String facStat;

        public String getFacNo() { return facNo; }
        public void setFacNo(String facNo) { this.facNo = facNo; }
        public String getFacName() { return facName; }
        public void setFacName(String facName) { this.facName = facName; }
        public String getFacType() { return facType; }
        public void setFacType(String facType) { this.facType = facType; }
        public String getOwner() { return owner; }
        public void setOwner(String owner) { this.owner = owner; }
        public String getLocality() { return locality; }
        public void setLocality(String locality) { this.locality = locality; }
        public String getFacStat() { return facStat; }
        public void setFacStat(String facStat) { this.facStat = facStat; }
    }

    public static class FacilityDependencySummary {
        private int caseCount;
        private int admissionCount;
        private int followupCount;
        private int labTestCount;

        public int getCaseCount() { return caseCount; }
        public void setCaseCount(int caseCount) { this.caseCount = caseCount; }
        public int getAdmissionCount() { return admissionCount; }
        public void setAdmissionCount(int admissionCount) { this.admissionCount = admissionCount; }
        public int getFollowupCount() { return followupCount; }
        public void setFollowupCount(int followupCount) { this.followupCount = followupCount; }
        public int getLabTestCount() { return labTestCount; }
        public void setLabTestCount(int labTestCount) { this.labTestCount = labTestCount; }

        public int getTotalDependencies() {
            return caseCount + admissionCount + followupCount + labTestCount;
        }

        public boolean hasAnyDependency() {
            return getTotalDependencies() > 0;
        }
    }

    // Row projection for Report 2: Reporting-Facility Activity
    public static class FacilityActivityRow {
        private String facNo;
        private String facName;
        private String facType;
        private String owner;
        private String locality;
        private String facStat;
        private int reportedCases;
        private int admissions;
        private int followups;
        private int labTests;

        public String getFacNo() { return facNo; }
        public void setFacNo(String facNo) { this.facNo = facNo; }
        public String getFacName() { return facName; }
        public void setFacName(String facName) { this.facName = facName; }
        public String getFacType() { return facType; }
        public void setFacType(String facType) { this.facType = facType; }
        public String getOwner() { return owner; }
        public void setOwner(String owner) { this.owner = owner; }
        public String getLocality() { return locality; }
        public void setLocality(String locality) { this.locality = locality; }
        public String getFacStat() { return facStat; }
        public void setFacStat(String facStat) { this.facStat = facStat; }
        public int getReportedCases() { return reportedCases; }
        public void setReportedCases(int reportedCases) { this.reportedCases = reportedCases; }
        public int getAdmissions() { return admissions; }
        public void setAdmissions(int admissions) { this.admissions = admissions; }
        public int getFollowups() { return followups; }
        public void setFollowups(int followups) { this.followups = followups; }
        public int getLabTests() { return labTests; }
        public void setLabTests(int labTests) { this.labTests = labTests; }
    }

    // ======== CREATE ========

    public void insertFacility(Connection conn, Facility f) throws SQLException {
        String sql = """
                INSERT INTO facilities (
                    fac_no, fac_name, fac_type, owner, location_id,
                    contact, phone, reg_date, fac_stat
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """;

        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, f.getFacNo());
            ps.setString(2, f.getFacName());
            ps.setString(3, f.getFacType());
            ps.setString(4, f.getOwner());
            ps.setInt(5, f.getLocationId());
            ps.setString(6, f.getContact());
            ps.setString(7, f.getPhone());
            ps.setObject(8, f.getRegDate());
            ps.setString(9, f.getFacStat());
            ps.executeUpdate();
        }
    }

    public void insertHospital(Connection conn, Hospital h) throws SQLException {
        String sql = "INSERT INTO hospitals (hosp_no, bed_count, emerg_svc) VALUES (?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, h.getHospNo());
            ps.setObject(2, h.getBedCount());
            ps.setString(3, h.getEmergSvc());
            ps.executeUpdate();
        }
    }

    public void insertLaboratory(Connection conn, Laboratory lab) throws SQLException {
        String sql = "INSERT INTO laboratories (lab_no, lab_lic, biosafe) VALUES (?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, lab.getLabNo());
            ps.setString(2, lab.getLabLic());
            ps.setString(3, lab.getBiosafe());
            ps.executeUpdate();
        }
    }

    public void insertHealthCenter(Connection conn, HealthCenter hc) throws SQLException {
        String sql = "INSERT INTO healthcenters (hc_no, catch_pop, rhu_no) VALUES (?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, hc.getHcNo());
            ps.setObject(2, hc.getCatchPop());
            ps.setString(3, hc.getRhuNo());
            ps.executeUpdate();
        }
    }

    // ======== READ ========

    // Read: Find Facility

    public Facility findFacilityByNo(Connection conn, String facNo) throws SQLException {
        String sql = """
                SELECT fac_no, fac_name, fac_type, owner, location_id,
                       contact, phone, reg_date, fac_stat
                FROM facilities
                WHERE fac_no = ?
                """;

        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, facNo);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }

                Facility f = new Facility();
                f.setFacNo(rs.getString("fac_no"));
                f.setFacName(rs.getString("fac_name"));
                f.setFacType(rs.getString("fac_type"));
                f.setOwner(rs.getString("owner"));
                f.setLocationId(rs.getInt("location_id"));
                f.setContact(rs.getString("contact"));
                f.setPhone(rs.getString("phone"));
                f.setRegDate(rs.getObject("reg_date", LocalDate.class));
                f.setFacStat(rs.getString("fac_stat"));

                return f;
            }
        }
    }

    public Hospital findHospitalByNo(Connection conn, String hospNo) throws SQLException {
        String sql = "SELECT hosp_no, bed_count, emerg_svc FROM hospitals WHERE hosp_no = ?";

        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, hospNo);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }

                Hospital h = new Hospital();
                h.setHospNo(rs.getString("hosp_no"));
                h.setBedCount(rs.getObject("bed_count", Long.class));
                h.setEmergSvc(rs.getString("emerg_svc"));

                return h;
            }
        }
    }

    public Laboratory findLaboratoryByNo(Connection conn, String labNo) throws SQLException {
        String sql = "SELECT lab_no, lab_lic, biosafe FROM laboratories WHERE lab_no = ?";

        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, labNo);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }

                Laboratory lab = new Laboratory();
                lab.setLabNo(rs.getString("lab_no"));
                lab.setLabLic(rs.getString("lab_lic"));
                lab.setBiosafe(rs.getString("biosafe"));

                return lab;
            }
        }
    }

    public HealthCenter findHealthCenterByNo(Connection conn, String hcNo) throws SQLException {
        String sql = "SELECT hc_no, catch_pop, rhu_no FROM healthcenters WHERE hc_no = ?";

        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, hcNo);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }

                HealthCenter hc = new HealthCenter();
                hc.setHcNo(rs.getString("hc_no"));
                hc.setCatchPop(rs.getObject("catch_pop", Long.class));
                hc.setRhuNo(rs.getString("rhu_no"));

                return hc;
            }
        }
    }

    // READ: Search, Filter, Summary

    public List<FacilitySummaryRow> searchFacilities(Connection conn, String searchRefOrName, String facType,
                                                     String owner, String locality, String facStat
    ) throws SQLException {
        StringBuilder sql = new StringBuilder("""
                SELECT f.fac_no, f.fac_name, f.fac_type, f.owner,
                       c.city_name AS locality, f.fac_stat
                FROM facilities f
                JOIN locations l ON f.location_id = l.location_id
                JOIN barangays b ON l.brgy_code = b.brgy_code
                JOIN cities c ON b.city_code = c.city_code
                WHERE 1 = 1
                """);

        List<Object> params = new ArrayList<>();

        if (searchRefOrName != null && !searchRefOrName.isBlank()) {
            sql.append(" AND (LOWER(f.fac_no) LIKE LOWER(?) OR LOWER(f.fac_name) LIKE LOWER(?))");
            String pattern = "%" + searchRefOrName.trim() + "%";
            params.add(pattern);
            params.add(pattern);
        }

        if (facType != null && !facType.isBlank()) {
            sql.append(" AND f.fac_type = ?");
            params.add(facType.trim());
        }

        if (owner != null && !owner.isBlank()) {
            sql.append(" AND f.owner = ?");
            params.add(owner.trim());
        }

        if (locality != null && !locality.isBlank()) {
            sql.append(" AND LOWER(c.city_name) = LOWER(?)");
            params.add(locality.trim());
        }

        if (facStat != null && !facStat.isBlank()) {
            sql.append(" AND f.fac_stat = ?");
            params.add(facStat.trim());
        }

        sql.append(" ORDER BY f.fac_name ASC, f.fac_no ASC");

        List<FacilitySummaryRow> rows = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql.toString())) {
            for (int i = 0; i < params.size(); i++) {
                ps.setObject(i + 1, params.get(i));
            }

            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    FacilitySummaryRow row = new FacilitySummaryRow();
                    row.setFacNo(rs.getString("fac_no"));
                    row.setFacName(rs.getString("fac_name"));
                    row.setFacType(rs.getString("fac_type"));
                    row.setOwner(rs.getString("owner"));
                    row.setLocality(rs.getString("locality"));
                    row.setFacStat(rs.getString("fac_stat"));
                    rows.add(row);
                }
            }
        }

        return rows;
    }

    // ======== UPDATE ========

    public int updateFacility(Connection conn, Facility f) throws SQLException {
        String sql = """
                UPDATE facilities
                SET fac_name = ?,
                    fac_type = ?,
                    owner = ?,
                    location_id = ?,
                    contact = ?,
                    phone = ?,
                    reg_date = ?,
                    fac_stat = ?
                WHERE fac_no = ?
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, f.getFacName());
            ps.setString(2, f.getFacType());
            ps.setString(3, f.getOwner());
            ps.setInt(4, f.getLocationId());
            ps.setString(5, f.getContact());
            ps.setString(6, f.getPhone());
            ps.setObject(7, f.getRegDate());
            ps.setString(8, f.getFacStat());
            ps.setString(9, f.getFacNo());
            return ps.executeUpdate();
        }
    }

    public int upsertHospital(Connection conn, Hospital h) throws SQLException {
        String sql = """
                INSERT INTO hospitals (hosp_no, bed_count, emerg_svc)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    bed_count = VALUES(bed_count),
                    emerg_svc = VALUES(emerg_svc)
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, h.getHospNo());
            ps.setObject(2, h.getBedCount());
            ps.setString(3, h.getEmergSvc());
            return ps.executeUpdate();
        }
    }

    public int upsertLaboratory(Connection conn, Laboratory lab) throws SQLException {
        String sql = """
                INSERT INTO laboratories (lab_no, lab_lic, biosafe)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    lab_lic = VALUES(lab_lic),
                    biosafe = VALUES(biosafe)
                """;

        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, lab.getLabNo());
            ps.setString(2, lab.getLabLic());
            ps.setString(3, lab.getBiosafe());

            return ps.executeUpdate();
        }
    }

    public int upsertHealthCenter(Connection conn, HealthCenter hc) throws SQLException {
        String sql = """
                INSERT INTO healthcenters (hc_no, catch_pop, rhu_no)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    catch_pop = VALUES(catch_pop),
                    rhu_no = VALUES(rhu_no)
                """;
                
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, hc.getHcNo());
            ps.setObject(2, hc.getCatchPop());
            ps.setString(3, hc.getRhuNo());

            return ps.executeUpdate();
        }
    }

    public int deleteHospitalByNo(Connection conn, String hospNo) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("DELETE FROM hospitals WHERE hosp_no = ?")) {
            ps.setString(1, hospNo);
            return ps.executeUpdate();
        }
    }

    public int deleteLaboratoryByNo(Connection conn, String labNo) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("DELETE FROM laboratories WHERE lab_no = ?")) {
            ps.setString(1, labNo);
            return ps.executeUpdate();
        }
    }

    public int deleteHealthCenterByNo(Connection conn, String hcNo) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("DELETE FROM healthcenters WHERE hc_no = ?")) {
            ps.setString(1, hcNo);
            return ps.executeUpdate();
        }
    }

    // TODO
    // --- DEPENDENCY / PARTICIPATION CHECKS & DELETION ---

    public FacilityDependencySummary getDependencies(Connection conn, String facNo) throws SQLException {
        FacilityDependencySummary summary = new FacilityDependencySummary();

        summary.setCaseCount(countByFacNo(conn, "SELECT COUNT(*) FROM cases WHERE fac_no = ?", facNo));
        summary.setAdmissionCount(countByFacNo(conn, "SELECT COUNT(*) FROM admissions WHERE hosp_no = ?", facNo));
        summary.setFollowupCount(countByFacNo(conn, "SELECT COUNT(*) FROM followups WHERE fac_no = ?", facNo));
        summary.setLabTestCount(countByFacNo(conn, "SELECT COUNT(*) FROM labtests WHERE lab_no = ?", facNo));

        return summary;
    }

    private int countByFacNo(Connection conn, String sql, String facNo) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, facNo);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getInt(1) : 0;
            }
        }
    }

    public int deleteFacilityByNo(Connection conn, String facNo) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("DELETE FROM facilities WHERE fac_no = ?")) {
            ps.setString(1, facNo);
            return ps.executeUpdate();
        }
    }

    // ======== REPORT ========

    public List<FacilityActivityRow> getReportingFacilityActivity(Connection conn, String facType,
                                                                  String locality, String facStat
    ) throws SQLException {
        StringBuilder sql = new StringBuilder("""
                SELECT f.fac_no,
                       f.fac_name,
                       f.fac_type,
                       f.owner,
                       c.city_name AS locality,
                       f.fac_stat,
                       COALESCE(cs.case_cnt, 0) AS reported_cases,
                       COALESCE(adm.adm_cnt, 0) AS admissions,
                       COALESCE(fu.fu_cnt, 0) AS followups,
                       COALESCE(lt.lt_cnt, 0) AS lab_tests
                FROM facilities f
                JOIN locations l ON f.location_id = l.location_id
                JOIN barangays b ON l.brgy_code = b.brgy_code
                JOIN cities c ON b.city_code = c.city_code
                LEFT JOIN (
                    SELECT fac_no, COUNT(*) AS case_cnt
                    FROM cases
                    GROUP BY fac_no
                ) cs ON cs.fac_no = f.fac_no
                LEFT JOIN (
                    SELECT hosp_no, COUNT(*) AS adm_cnt
                    FROM admissions
                    GROUP BY hosp_no
                ) adm ON adm.hosp_no = f.fac_no
                LEFT JOIN (
                    SELECT fac_no, COUNT(*) AS fu_cnt
                    FROM followups
                    GROUP BY fac_no
                ) fu ON fu.fac_no = f.fac_no
                LEFT JOIN (
                    SELECT lab_no, COUNT(*) AS lt_cnt
                    FROM labtests
                    GROUP BY lab_no
                ) lt ON lt.lab_no = f.fac_no
                WHERE 1 = 1
                """);

        List<Object> params = new ArrayList<>();

        if (facType != null && !facType.isBlank()) {
            sql.append(" AND f.fac_type = ?");
            params.add(facType.trim());
        }

        if (locality != null && !locality.isBlank()) {
            sql.append(" AND LOWER(c.city_name) = LOWER(?)");
            params.add(locality.trim());
        }

        if (facStat != null && !facStat.isBlank()) {
            sql.append(" AND f.fac_stat = ?");
            params.add(facStat.trim());
        }

        sql.append(" ORDER BY f.fac_name ASC, f.fac_no ASC");

        List<FacilityActivityRow> rows = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql.toString())) {
            for (int i = 0; i < params.size(); i++) {
                ps.setObject(i + 1, params.get(i));
            }
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    FacilityActivityRow r = new FacilityActivityRow();
                    r.setFacNo(rs.getString("fac_no"));
                    r.setFacName(rs.getString("fac_name"));
                    r.setFacType(rs.getString("fac_type"));
                    r.setOwner(rs.getString("owner"));
                    r.setLocality(rs.getString("locality"));
                    r.setFacStat(rs.getString("fac_stat"));
                    r.setReportedCases(rs.getInt("reported_cases"));
                    r.setAdmissions(rs.getInt("admissions"));
                    r.setFollowups(rs.getInt("followups"));
                    r.setLabTests(rs.getInt("lab_tests"));
                    rows.add(r);
                }
            }
        }

        return rows;
    }
}