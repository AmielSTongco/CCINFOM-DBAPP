package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "facilities")
public class Facility {

    @Id
    @Column(name = "fac_no", nullable = false, length = 20)
    private String facNo;

    @Column(name = "fac_name", nullable = false, length = 150)
    private String facName;

    @Column(name = "fac_type", nullable = false)
    private String facType;

    @Column(name = "owner", nullable = false)
    private String owner;

    @Column(name = "location_id", nullable = false)
    private int locationId;

    @Column(name = "contact", nullable = false, length = 120)
    private String contact;

    @Column(name = "phone", length = 30)
    private String phone;

    @Column(name = "reg_date", nullable = false)
    private LocalDate regDate;

    @Column(name = "fac_stat", nullable = false)
    private String facStat = "Active";

     // location (joined from cities)
    private String locality;

    // type-specific (joined from the type tables, null when not applicable)
    private String bedCount;     // Hospital
    private String emergSvc;     // Hospital
    private String catchPop;     // HealthCenter
    private String rhuNo;        // HealthCenter
    private String labLic;       // Laboratory
    private String biosafe;      // Laboratory

    public Facility() {}

    public String getFacNo() { return facNo; }
    public void setFacNo(String facNo) { this.facNo = facNo; }

    public String getFacName() { return facName; }
    public void setFacName(String facName) { this.facName = facName; }

    public String getFacType() { return facType; }
    public void setFacType(String facType) { this.facType = facType; }

    public String getOwner() { return owner; }
    public void setOwner(String owner) { this.owner = owner; }

    public int getLocationId() { return locationId; }
    public void setLocationId(int locationId) { this.locationId = locationId; }

    public String getContact() { return contact; }
    public void setContact(String contact) { this.contact = contact; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public LocalDate getRegDate() { return regDate; }
    public void setRegDate(LocalDate regDate) { this.regDate = regDate; }

    public String getFacStat() { return facStat; }
    public void setFacStat(String facStat) { this.facStat = facStat; }

    public String getLocality() { return locality; }
    public void setLocality(String locality) { this.locality = locality; }

    public String getBedCount() { return bedCount; }
    public void setBedCount(String bedCount) { this.bedCount = bedCount; }

    public String getEmergSvc() { return emergSvc; }
    public void setEmergSvc(String emergSvc) { this.emergSvc = emergSvc; }

    public String getCatchPop() { return catchPop; }
    public void setCatchPop(String catchPop) { this.catchPop = catchPop; }

    public String getRhuNo() { return rhuNo; }
    public void setRhuNo(String rhuNo) { this.rhuNo = rhuNo; }

    public String getLabLic() { return labLic; }
    public void setLabLic(String labLic) { this.labLic = labLic; }

    public String getBiosafe() { return biosafe; }
    public void setBiosafe(String biosafe) { this.biosafe = biosafe; }
}