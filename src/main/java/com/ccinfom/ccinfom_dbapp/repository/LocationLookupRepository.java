package com.ccinfom.ccinfom_dbapp.repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

import com.ccinfom.ccinfom_dbapp.model.Barangay;
import com.ccinfom.ccinfom_dbapp.model.City;
import com.ccinfom.ccinfom_dbapp.model.Location;

public class LocationLookupRepository {

    public List<City> findAllCities(Connection conn) throws SQLException {
        String sql = "SELECT city_code, city_name FROM cities ORDER BY city_name ASC, city_code ASC";
        List<City> cities = new ArrayList<>();

        try (PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                City city = new City();
                city.setCityCode(rs.getString("city_code"));
                city.setCityName(rs.getString("city_name"));
                cities.add(city);
            }
        }
        return cities;
    }

    public List<Barangay> findBarangaysByCity(Connection conn, String cityCode) throws SQLException {
        String sql = """
                SELECT brgy_code, brgy_name, city_code
                FROM barangays
                WHERE city_code = ?
                ORDER BY brgy_name ASC, brgy_code ASC
                """;
        List<Barangay> list = new ArrayList<>();

        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, cityCode);

            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Barangay brgy = new Barangay();
                    brgy.setBrgyCode(rs.getString("brgy_code"));
                    brgy.setBrgyName(rs.getString("brgy_name"));
                    brgy.setCityCode(rs.getString("city_code"));
                    list.add(brgy);
                }
            }
        }

        return list;
    }

    public Location findLocationById(Connection conn, Integer locationId) throws SQLException {
        String sql = "SELECT location_id, address, brgy_code FROM locations WHERE location_id = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, locationId);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }

                Location loc = new Location();
                loc.setLocationId(rs.getInt("location_id"));
                loc.setAddress(rs.getString("address"));
                loc.setBrgyCode(rs.getString("brgy_code"));

                return loc;
            }
        }
    }

    public String findLocalityNameByLocationId(Connection conn, Integer locationId) throws SQLException {
        String sql = """
                SELECT c.city_name
                FROM locations l
                JOIN barangays b ON l.brgy_code = b.brgy_code
                JOIN cities c ON b.city_code = c.city_code
                WHERE l.location_id = ?
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, locationId);

            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()){
                    return rs.getString("city_name");
                }
                else {
                    return null;
                }
            }
        }
    }
}