package com.ccinfom.ccinfom_dbapp.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "barangays")
public class Barangay {

    @Id
    @Column(name = "brgy_code", nullable = false, length = 12)
    private String brgyCode;

    @Column(name = "brgy_name", nullable = false, length = 100)
    private String brgyName;

    @Column(name = "city_code", nullable = false, length = 12)
    private String cityCode;

    public Barangay() {
    }

    public String getBrgyCode() {
        return brgyCode;
    }

    public void setBrgyCode(String brgyCode) {
        this.brgyCode = brgyCode;
    }

    public String getBrgyName() {
        return brgyName;
    }

    public void setBrgyName(String brgyName) {
        this.brgyName = brgyName;
    }

    public String getCityCode() {
        return cityCode;
    }

    public void setCityCode(String cityCode) {
        this.cityCode = cityCode;
    }
}