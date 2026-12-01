package com.ccinfom.ccinfom_dbapp.repository;

import com.ccinfom.ccinfom_dbapp.model.LabTest;
import com.ccinfom.ccinfom_dbapp.model.LabTestId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LabTestRepository extends JpaRepository<LabTest, LabTestId> {
}