package com.ccinfom.ccinfom_dbapp.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "hospitals")
public class Hospital {

    @Id
    @Column(name = "hosp_no", nullable = false, length = 20)
    private String hospNo;

    @Column(name = "bed_count")
    private Long bedCount;

    @Column(name = "emerg_svc")
    private String emergSvc;

    public Hospital() {
    }

    public String getHospNo() {
        return hospNo;
    }

    public void setHospNo(String hospNo) {
        this.hospNo = hospNo;
    }

    public Long getBedCount() {
        return bedCount;
    }

    public void setBedCount(Long bedCount) {
        this.bedCount = bedCount;
    }

    public String getEmergSvc() {
        return emergSvc;
    }

    public void setEmergSvc(String emergSvc) {
        this.emergSvc = emergSvc;
    }
}