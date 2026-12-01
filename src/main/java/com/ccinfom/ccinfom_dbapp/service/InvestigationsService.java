package com.ccinfom.ccinfom_dbapp.service;

import com.ccinfom.ccinfom_dbapp.dao.InvestigationsDAO;
import com.ccinfom.ccinfom_dbapp.model.Investigations;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class InvestigationsService {

    private final InvestigationsDAO investigationsDAO;

    public InvestigationsService(InvestigationsDAO investigationsDAO) {
        this.investigationsDAO = investigationsDAO;
    }

    public List<Investigations> getAllInvestigations() {
        return investigationsDAO.findAll();
    }

    public Optional<Investigations> getInvestigation(Integer investId) {
        return investigationsDAO.findById(investId);
    }
}