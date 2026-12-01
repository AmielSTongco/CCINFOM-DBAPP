package com.ccinfom.ccinfom_dbapp.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "laboratories")
public class Laboratory {

    @Id
    @Column(name = "lab_no", nullable = false, length = 20)
    private String labNo;

    @Column(name = "lab_lic", length = 60)
    private String labLic;

    @Column(name = "biosafe", length = 60)
    private String biosafe;

    public Laboratory() {
    }

    public String getLabNo() {
        return labNo;
    }

    public void setLabNo(String labNo) {
        this.labNo = labNo;
    }

    public String getLabLic() {
        return labLic;
    }

    public void setLabLic(String labLic) {
        this.labLic = labLic;
    }

    public String getBiosafe() {
        return biosafe;
    }

    public void setBiosafe(String biosafe) {
        this.biosafe = biosafe;
    }
}