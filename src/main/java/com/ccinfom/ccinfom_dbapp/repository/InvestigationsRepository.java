package com.ccinfom.ccinfom_dbapp.repository;

import com.ccinfom.ccinfom_dbapp.model.Investigations;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestigationsRepository
        extends JpaRepository<Investigations, Integer> {
}