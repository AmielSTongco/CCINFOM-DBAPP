package com.ccinfom.ccinfom_dbapp.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "healthcenters")
public class HealthCenter {

    @Id
    @Column(name = "hc_no", nullable = false, length = 20)
    private String hcNo;

    @Column(name = "catch_pop")
    private Long catchPop;

    @Column(name = "rhu_no", length = 30)
    private String rhuNo;

    public HealthCenter() {
    }

    public String getHcNo() {
        return hcNo;
    }

    public void setHcNo(String hcNo) {
        this.hcNo = hcNo;
    }

    public Long getCatchPop() {
        return catchPop;
    }

    public void setCatchPop(Long catchPop) {
        this.catchPop = catchPop;
    }

    public String getRhuNo() {
        return rhuNo;
    }

    public void setRhuNo(String rhuNo) {
        this.rhuNo = rhuNo;
    }
}