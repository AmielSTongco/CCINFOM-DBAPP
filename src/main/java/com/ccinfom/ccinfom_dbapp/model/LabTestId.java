package com.ccinfom.ccinfom_dbapp.model;

import java.io.Serializable;
import java.util.Objects;

public class LabTestId implements Serializable {

    private String caseNo;
    private Integer testNo;

    public LabTestId() {
    }

    public LabTestId(String caseNo, Integer testNo) {
        this.caseNo = caseNo;
        this.testNo = testNo;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;

        if (!(o instanceof LabTestId)) return false;

        LabTestId that = (LabTestId) o;

        return Objects.equals(caseNo, that.caseNo)
                && Objects.equals(testNo, that.testNo);
    }

    @Override
    public int hashCode() {
        return Objects.hash(caseNo, testNo);
    }
}