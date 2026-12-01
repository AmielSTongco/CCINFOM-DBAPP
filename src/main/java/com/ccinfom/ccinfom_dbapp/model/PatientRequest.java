package com.ccinfom.ccinfom_dbapp.model;

import java.time.LocalDate;

public record PatientRequest(
    String lastName,
    String firstName,
    String middleName,
    LocalDate birthDate,
    String sex,
    String phone,
    String address,
    String brgyCode
) {}