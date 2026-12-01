package com.ccinfom.ccinfom_dbapp.service;

import com.ccinfom.ccinfom_dbapp.model.Investigations;
import com.ccinfom.ccinfom_dbapp.repository.InvestigationsRepository;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class InvestigationsService {
    private final InvestigationsRepository investigationsRepository;

    public InvestigationsService(InvestigationsRepository investigationsRepository) {
        this.investigationsRepository = investigationsRepository;
    }

    public List<Investigations> getAllInvestigations() {
        return investigationsRepository.findAll();
    }

    public Optional<Investigations> getInvestigation(Integer investId) {
        return investigationsRepository.findById(investId);
    }
}