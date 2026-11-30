package com.ccinfom.ccinfom_dbapp.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "investigations")
public class Investigations {
    @Id
    @Column(name = "invest_id")
    private Integer investId;

    @Column(name = "invest_name", nullable = false, length = 60)
    private String investName;

    public Investigations() {
    }

    public Integer getInvestId() {
        return investId;
    }

    public void setInvestId(Integer investId) {
        this.investId = investId;
    }

    public String getInvestName() {
        return investName;
    }

    public void setInvestName(String investName) {
        this.investName = investName;
    }
}