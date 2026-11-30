package com.ccinfom.ccinfom_dbapp.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import com.ccinfom.ccinfom_dbapp.model.Admission;
import com.ccinfom.ccinfom_dbapp.model.AdmissionId;

public interface AdmissionRepository extends JpaRepository<Admission, AdmissionId> {

}