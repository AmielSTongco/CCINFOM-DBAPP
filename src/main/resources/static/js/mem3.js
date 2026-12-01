function initializeCasePanels() {
    const dashboard = document.getElementById("caseDashboard");

    if (!dashboard) {
        console.error("Case dashboard not found.");
        return;
    }

    // =====================================
    // SHARED DATA AND SETTINGS
    // =====================================

    const cases = [];
    let listedCases = [];
    const followups = [];

    let diseases = [];
    let facilities = [];

    const casesPerPage = 5;
    const followupsPerPage = 5;

    let currentCasePage = 1;
    let currentFollowupPage = 1;

    // Case registration state
    let editingCaseReference = null;
    let editingCaseRevision = null;
    let notificationsChecked = false;
    let checkedPatientReference = "";
    let checkedDisease = "";
    let notificationCheckToken = "";
    let caseSearchRequest = 0;

    // Case records state
    let selectedCaseReference = null;
    let selectedCaseRevision = null;
    let caseDetailsRequest = 0;
    let coverageReportRequest = 0;

    // Follow-up state (followId of the entry being corrected or removed)
    let editingFollowId = null;
    let editingFollowRevision = null;
    let removingFollowup = null;

    // =====================================
    // HELPER FUNCTIONS
    // =====================================

    async function requestJson(url, options) {
        const response = await fetch(url, options);

        if (!response.ok) {
            const errorMessage = await response.text();
            throw new Error(errorMessage || "The request could not be completed.");
        }

        const text = await response.text();
        return text ? JSON.parse(text) : null;
    }

    function jsonOptions(method, data, revision) {
        const headers = { "Content-Type": "application/json" };
        if (revision) headers["If-Match"] = '"' + revision + '"';
        return {
            method: method,
            headers: headers,
            body: JSON.stringify(data)
        };
    }

    function formatDateTime(value) {
        return value ? new Date(value).toLocaleString() : "N/A";
    }

    function sameReference(a, b) {
        return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
    }

    function createEmptyRow(colspan, message) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = colspan;
        cell.className = "empty-table";
        cell.textContent = message;

        row.appendChild(cell);
        return row;
    }

    function createStatusBadge(value) {
        const badge = document.createElement("span");

        badge.className = "case-status " + String(value).toLowerCase().replace(/\s+/g, "-");
        badge.textContent = value || "N/A";

        return badge;
    }

    function fillSelect(select, items, valueKey, textKey, placeholder) {
        select.innerHTML = "";

        const first = document.createElement("option");
        first.value = "";
        first.textContent = placeholder;
        select.appendChild(first);

        items.forEach(function (item) {
            const option = document.createElement("option");
            option.value = item[valueKey];
            option.textContent = item[textKey];
            select.appendChild(option);
        });
    }

    function compareCases(a, b) {
        // 1. Notification timestamp: newest first
        const timeA = new Date(a.notifiedAt).getTime() || 0;
        const timeB = new Date(b.notifiedAt).getTime() || 0;

        if (timeA !== timeB) {
            return timeB - timeA;
        }

        // 2. Case reference: ascending
        return String(a.caseReference).localeCompare(String(b.caseReference));
    }

    // Backend case -> frontend case
    function mapCase(item) {
        return {
            caseReference: item.caseNo,
            revision: item.revision,
            patientReference: item.patNo,
            patientName: item.patientName || "",
            diseaseId: item.disease,
            disease: item.disease || "",
            facilityId: item.facNo,
            facility: item.facNo + " — " + (item.facilityName || ""),
            localRef: item.localRef,
            notifiedAt: item.reportedAt || "",
            onsetDate: item.onsetDate ? item.onsetDate.substring(0, 10) : "",
            classDate: item.classDate || "",
            outDate: item.outDate || "",
            locality: item.locality || "",
            localityCode: item.localityCode,
            address: item.address || "",
            barangayCode: item.barangayCode || "",
            barangayName: item.barangayName || "",
            cityCode: item.cityCode || "",
            cityName: item.cityName || "",
            classification: item.classification,
            status: item.status,
            outcome: item.outcome || "Unknown",
            remarks: item.remarks || ""
        };
    }

    // Backend follow-up -> frontend follow-up
    function mapFollowup(item) {
        return {
            followId: JSON.stringify([item.caseNo, item.visitNo]),
            revision: item.revision,
            visitNo: item.visitNo,
            staff: item.staff || "",
            facNo: item.facNo,
            facilityName: item.facilityName,
            caseReference: item.caseNo,
            method: item.method,
            contact: item.contact || "",
            finding: item.finding || "",
            remarks: item.remarks || "",
            attemptDate: item.attemptDate || "",
            nextDate: item.nextDate ? item.nextDate.substring(0, 10) : "",
            attemptStatus: item.attemptStatus
        };
    }

    function findCase(reference) {
        return cases.find(function (item) {
            return sameReference(item.caseReference, reference);
        });
    }

    function getLinkedFollowups(reference) {
        return followups.filter(function (item) {
            return sameReference(item.caseReference, reference);
        });
    }

    // =====================================
    // DASHBOARD PANEL NAVIGATION
    // =====================================

    const cards = [
        { button: "registrationButton", view: "registrationView" },
        { button: "caseRecordsButton", view: "caseRecordsView" },
        { button: "followupButton", view: "followupView" },
        { button: "coverageReportButton", view: "coverageReportView" }
    ];

    // Functions assigned later by each panel.
    let refreshCaseRecords = function () {};
    let refreshFollowupRecords = function () {};

    function closeAllViews() {
        cancelCaseDetails();
        coverageReportRequest++;
        cards.forEach(function (card) {
            const view = document.getElementById(card.view);

            if (view) {
                view.style.display = "none";
            }
        });
    }

    function openView(viewId) {
        const view = document.getElementById(viewId);

        if (!view) {
            return;
        }

        closeAllViews();
        dashboard.style.display = "none";
        view.style.display = "grid";

        if (viewId === "caseRecordsView") {
            refreshCaseRecords();
        }

        if (viewId === "followupView") {
            refreshFollowupRecords();
        }
    }

    cards.forEach(function (card) {
        const button = document.getElementById(card.button);
        const view = document.getElementById(card.view);

        if (!button || !view) {
            console.error("Missing element:", card.button, card.view);
            return;
        }

        button.addEventListener("click", function (event) {
            event.preventDefault();
            openView(card.view);
        });
    });

    document.querySelectorAll(".exit-panel-button").forEach(function (button) {
        button.addEventListener("click", function () {
            closeAllViews();
            dashboard.style.display = "grid";
        });
    });

    // =====================================
    // REGISTRATION ELEMENTS
    // =====================================

    const checkPatientReference = document.getElementById("checkPatientReference");
    const checkDisease = document.getElementById("checkDisease");
    const checkNotificationsButton = document.getElementById("checkNotifications");
    const clearNotificationCheckButton = document.getElementById("clearNotificationCheck");
    const existingNotificationsBody = document.getElementById("existingNotificationsBody");
    const notificationCheckMessage = document.getElementById("notificationCheckMessage");

    const caseFormHeading = document.getElementById("caseFormHeading");
    const caseReference = document.getElementById("caseReference");
    const patientReference = document.getElementById("patientReference");
    const patientName = document.getElementById("patientName");
    const caseDisease = document.getElementById("caseDisease");
    const caseFacility = document.getElementById("caseFacility");
    const notificationTimestamp = document.getElementById("notificationTimestamp");
    const onsetDate = document.getElementById("onsetDate");
    const caseLocality = document.getElementById("caseLocality");
    const residenceFields = {
        address: document.getElementById("episodeAddress"),
        barangayCode: document.getElementById("episodeBarangayCode"),
        barangayName: document.getElementById("episodeBarangayName"),
        cityCode: document.getElementById("episodeCityCode"),
        cityName: document.getElementById("episodeCityName")
    };
    const caseClassification = document.getElementById("caseClassification");
    const caseStatus = document.getElementById("caseStatus");
    const caseOutcome = document.getElementById("caseOutcome");
    const caseRemarks = document.getElementById("caseRemarks");
    const caseLocalReference = document.getElementById("caseLocalReference");
    const classificationDate = document.getElementById("classificationDate");
    const outcomeDate = document.getElementById("outcomeDate");
    const newEpisodeGroup = document.getElementById("newEpisodeGroup");
    const confirmNewEpisode = document.getElementById("confirmNewEpisode");
    const reviewGroup = document.getElementById("reviewGroup");
    const confirmReviewed = document.getElementById("confirmReviewed");
    const editLockMessage = document.getElementById("editLockMessage");
    const saveCaseButton = document.getElementById("saveCase");
    const clearCaseButton = document.getElementById("clearCase");

    if (!checkPatientReference || !checkDisease || !checkNotificationsButton || !clearNotificationCheckButton || !existingNotificationsBody || !notificationCheckMessage || !caseFormHeading || !caseReference || !patientReference || !patientName || !caseDisease || !caseFacility || !notificationTimestamp || !onsetDate || !caseLocality || Object.values(residenceFields).some(field => !field) || !caseClassification || !caseStatus || !caseOutcome || !caseRemarks || !caseLocalReference || !classificationDate || !outcomeDate || !newEpisodeGroup || !confirmNewEpisode || !reviewGroup || !confirmReviewed || !editLockMessage || !saveCaseButton || !clearCaseButton) {
        console.error("Some Case Registration elements are missing.");
        return;
    }

    // =====================================
    // LOAD LOOKUPS, CASES, AND FOLLOW-UPS FROM BACKEND
    // =====================================

    const filterFacility = document.getElementById("filterFacility");
    const filterDisease = document.getElementById("filterDisease");
    const reportDisease = document.getElementById("reportDisease");
    const reportLocality = document.getElementById("reportLocality");

    async function loadLookups() {
        caseDisease.innerHTML = '<option value="">Loading diseases...</option>';
        caseFacility.innerHTML = '<option value="">Loading facilities...</option>';

        try {
            const lookups = await requestJson("/api/cases/lookups");
            diseases = lookups.diseases.map(function (name) {
                return { diseaseId: name, diseaseName: name };
            });
            facilities = lookups.facilities.map(function (item) {
                return { facNo: item.facNo, facName: item.facNo + " — " + item.facName, facType: item.facType };
            });

            fillSelect(caseDisease, diseases, "diseaseId", "diseaseName", "Select disease");
            fillSelect(caseFacility, facilities, "facNo", "facName", "Select reporting facility");
            fillSelect(checkDisease, diseases, "diseaseId", "diseaseName", "Select disease");
            fillSelect(reportDisease, diseases, "diseaseId", "diseaseName", "All Diseases");
            fillSelect(filterDisease, diseases, "diseaseName", "diseaseName", "All Diseases");
            fillSelect(filterFacility, facilities, "facNo", "facName", "All Facilities");
            const followupFacilities = facilities.filter(function (item) {
                return item.facType === "Hospital" || item.facType === "HealthCenter";
            });
            fillSelect(activityFacility, followupFacilities, "facNo", "facName", "Select hospital or health center");
            fillSelect(reportLocality, lookups.localities, "code", "name", "All Localities");
        }

        catch (error) {
            console.error("Error loading lookups:", error);
            caseDisease.innerHTML = '<option value="">Unable to load diseases</option>';
            caseFacility.innerHTML = '<option value="">Unable to load facilities</option>';
            alert("Unable to retrieve diseases and facilities from the server.");
        }
    }

    async function loadCases() {
        try {
            const savedCases = await requestJson("/api/cases") || [];

            cases.length = 0;
            savedCases.forEach(function (item) {
                cases.push(mapCase(item));
            });

            await searchCaseRecords();
        }

        catch (error) {
            console.error("Error loading cases:", error);
            alert("Unable to load case records from the server.");
        }
    }

    async function loadFollowups() {
        try {
            const savedFollowups = await requestJson("/api/followups") || [];

            followups.length = 0;
            savedFollowups.forEach(function (item) {
                followups.push(mapFollowup(item));
            });
        }

        catch (error) {
            console.error("Error loading follow-ups:", error);
            alert("Unable to load follow-up activities from the server.");
        }
    }

    // =====================================
    // CHECK EXISTING NOTIFICATIONS
    // =====================================

    function resetNotificationCheck() {
        notificationsChecked = false;
        checkedPatientReference = "";
        checkedDisease = "";
        notificationCheckToken = "";
        confirmNewEpisode.checked = false;
        existingNotificationsBody.innerHTML = "";
        existingNotificationsBody.appendChild(createEmptyRow(7, "Check notifications to display existing cases."));
        notificationCheckMessage.textContent = "No notification check performed yet.";
    }

    async function checkExistingNotifications() {
        const patientValue = checkPatientReference.value.trim();
        const diseaseValue = checkDisease.value;
        resetNotificationCheck();

        if (!patientValue) {
            alert("Please enter the Patient Reference.");
            checkPatientReference.focus();
            return;
        }

        if (!diseaseValue) {
            alert("Select the disease to check its full notification history.");
            checkDisease.focus();
            return;
        }
        const params = new URLSearchParams({ patNo: patientValue, disease: diseaseValue });

        let matches;

        try {
            const check = await requestJson("/api/cases/check?" + params.toString());
            if (checkPatientReference.value.trim() !== patientValue || checkDisease.value !== diseaseValue) {
                return;
            }
            matches = check.cases.map(mapCase).sort(compareCases);
            notificationCheckToken = check.token;
        }

        catch (error) {
            console.error("Error checking notifications:", error);
            alert(error.message || "Unable to check existing notifications.");
            return;
        }

        existingNotificationsBody.innerHTML = "";

        if (matches.length === 0) {
            existingNotificationsBody.appendChild(createEmptyRow(7, "No existing notifications found."));
            notificationCheckMessage.textContent = "No matching notification found. You can register a new episode.";
        }

        else {
            matches.forEach(function (item) {
                const row = document.createElement("tr");
                const values = [
                    item.caseReference,
                    item.patientReference,
                    item.disease,
                    item.facility,
                    formatDateTime(item.notifiedAt),
                    item.classification,
                    item.status
                ];

                values.forEach(function (value, index) {
                    const cell = document.createElement("td");

                    if (index === 5 || index === 6) {
                        cell.appendChild(createStatusBadge(value));
                    }

                    else {
                        cell.textContent = value || "N/A";
                    }

                    row.appendChild(cell);
                });

                existingNotificationsBody.appendChild(row);
                row.tabIndex = 0;
                row.classList.add("notification-row");
                row.title = "Open this case and its linked activities";
                const openNotification = function () {
                    openView("caseRecordsView");
                    showCaseDetails(item.caseReference);
                };
                row.addEventListener("click", openNotification);
                row.addEventListener("keydown", function (event) {
                    if (event.key === "Enter") openNotification();
                });
            });

            notificationCheckMessage.textContent = matches.length + " existing notification(s) found. A new case can only be registered when the earlier episode of the same disease is Closed or Discarded.";
        }

        notificationsChecked = true;
        checkedPatientReference = patientValue;
        checkedDisease = diseaseValue;

        // Carry the checked patient into the case form for convenience.
        if (editingCaseReference === null) {
            patientReference.value = patientValue;

            if (checkDisease.value) {
                caseDisease.value = checkDisease.value;
            }

            lookupPatientName();
        }
    }

    checkNotificationsButton.addEventListener("click", checkExistingNotifications);

    clearNotificationCheckButton.addEventListener("click", function () {
        checkPatientReference.value = "";
        checkDisease.value = "";
        resetNotificationCheck();
    });
    checkPatientReference.addEventListener("input", resetNotificationCheck);
    checkDisease.addEventListener("change", resetNotificationCheck);

    // =====================================
    // PATIENT LOOKUP
    // =====================================

    function fillEpisodeResidence(item) {
        caseLocality.value = item.locality || "";
        Object.entries(residenceFields).forEach(function ([key, field]) {
            field.value = item[key] || "";
        });
    }

    async function lookupPatientName() {
        const reference = patientReference.value.trim();
        if (editingCaseReference !== null) return;
        patientName.value = "";
        fillEpisodeResidence({});

        if (!reference) {
            return;
        }

        try {
            const patient = await requestJson("/api/cases/patients/" + encodeURIComponent(reference));

            if (patient && patient.patientName) {
                if (patientReference.value.trim() !== reference) return;
                patientName.value = patient.patientName;
                fillEpisodeResidence(patient);
            }
        }

        catch (error) {
            console.warn("Patient not found:", error.message);
        }
    }

    patientReference.addEventListener("change", lookupPatientName);

    // =====================================
    // CASE FORM MODES
    // =====================================

    function updateOutcomeDate() {
        const unknown = caseOutcome.value === "Unknown";
        outcomeDate.disabled = editingCaseReference === null || unknown;
        outcomeDate.required = caseOutcome.value === "Recovered" || caseOutcome.value === "Died";
        if (unknown) outcomeDate.value = "";
    }

    caseOutcome.addEventListener("change", updateOutcomeDate);

    function setEditMode(isEditing) {
        // Identifying details stay as registered while a case is being updated.
        patientReference.disabled = isEditing;
        caseDisease.disabled = isEditing;
        caseFacility.disabled = isEditing;
        notificationTimestamp.disabled = isEditing;
        caseLocality.disabled = isEditing;
        caseLocalReference.disabled = isEditing;
        caseStatus.disabled = !isEditing;

        // New episodes start open with an unknown outcome.
        caseOutcome.disabled = !isEditing;

        if (!isEditing) {
            caseOutcome.value = "Unknown";
        }
        updateOutcomeDate();

        newEpisodeGroup.style.display = isEditing ? "none" : "flex";
        reviewGroup.style.display = isEditing ? "flex" : "none";
        editLockMessage.style.display = "block";

        caseFormHeading.textContent = isEditing ? "Update Case" : "Case Details";
        saveCaseButton.textContent = isEditing ? "Update Case" : "Register Case";
    }

    function clearCaseForm() {
        caseReference.value = "";
        patientReference.value = "";
        patientName.value = "";
        caseDisease.value = "";
        caseFacility.value = "";
        notificationTimestamp.value = "";
        onsetDate.value = "";
        fillEpisodeResidence({});
        caseClassification.value = "";
        caseStatus.value = "Open";
        caseOutcome.value = "Unknown";
        caseRemarks.value = "";
        caseLocalReference.value = "";
        classificationDate.value = "";
        outcomeDate.value = "";
        confirmNewEpisode.checked = false;
        confirmReviewed.checked = false;

        editingCaseReference = null;
        editingCaseRevision = null;
        setEditMode(false);
    }

    clearCaseButton.addEventListener("click", clearCaseForm);

    function loadCaseIntoForm(item) {
        // Switch mode first so the outcome field is enabled before it is filled.
        editingCaseReference = item.caseReference;
        editingCaseRevision = item.revision;
        setEditMode(true);

        caseReference.value = item.caseReference;
        patientReference.value = item.patientReference;
        patientName.value = item.patientName;
        caseDisease.value = item.diseaseId;
        caseFacility.value = item.facilityId;
        notificationTimestamp.value = item.notifiedAt;
        onsetDate.value = item.onsetDate;
        fillEpisodeResidence(item);
        caseClassification.value = item.classification;
        caseStatus.value = item.status;
        caseOutcome.value = item.outcome;
        caseRemarks.value = item.remarks;
        caseLocalReference.value = item.localRef;
        classificationDate.value = item.classDate;
        outcomeDate.value = item.outDate;
        updateOutcomeDate();
        confirmReviewed.checked = false;
    }

    // =====================================
    // VALIDATE CASE
    // =====================================

    function validateCase() {
        const isEditing = editingCaseReference !== null;

        const requiredFields = [
            { value: patientReference.value.trim(), name: "Patient Reference", field: patientReference },
            { value: caseDisease.value, name: "Disease", field: caseDisease },
            { value: caseFacility.value, name: "Reporting Facility", field: caseFacility },
            { value: caseLocalReference.value.trim(), name: "Facility Notification Reference", field: caseLocalReference },
            { value: notificationTimestamp.value, name: "Notification Date and Time", field: notificationTimestamp },
            { value: caseLocality.value.trim(), name: "Episode Residence (Locality)", field: caseLocality },
            { value: caseClassification.value, name: "Classification", field: caseClassification },
            { value: classificationDate.value, name: "Classification Assessment Date", field: classificationDate },
            { value: caseStatus.value, name: "Status", field: caseStatus }
        ];

        for (const item of requiredFields) {
            if (!item.value) {
                alert("Please enter the " + item.name + ".");
                item.field.focus();
                return false;
            }
        }

        if (new Date(notificationTimestamp.value) > new Date()) {
            alert("Notification Date and Time cannot be in the future.");
            notificationTimestamp.focus();
            return false;
        }

        if (onsetDate.value && onsetDate.value > notificationTimestamp.value.slice(0, 10)) {
            alert("Onset Date cannot be later than the notification date.");
            onsetDate.focus();
            return false;
        }

        if (isEditing && (caseOutcome.value === "Recovered" || caseOutcome.value === "Died") && !outcomeDate.value) {
            alert("Please enter the known outcome assessment or event date.");
            outcomeDate.focus();
            return false;
        }

        if (!isEditing) {
            if (!notificationsChecked || !sameReference(checkedPatientReference, patientReference.value)
                    || checkedDisease !== caseDisease.value) {
                alert("Check the existing notifications for this patient before registering a new case.");
                checkPatientReference.focus();
                return false;
            }

            if (!confirmNewEpisode.checked) {
                alert("Confirm that this is a genuinely new episode.");
                confirmNewEpisode.focus();
                return false;
            }
        }

        else if (!confirmReviewed.checked) {
            alert("Confirm that you reviewed the case and its linked follow-up activities.");
            confirmReviewed.focus();
            return false;
        }

        return true;
    }

    // =====================================
    // SAVE OR UPDATE CASE
    // =====================================

    saveCaseButton.addEventListener("click", async function () {
        if (!validateCase()) {
            return;
        }

        try {
            if (editingCaseReference === null) {
                // REGISTER NEW EPISODE
                const newCase = {
                    patNo: patientReference.value.trim(),
                    disease: caseDisease.value,
                    facNo: caseFacility.value,
                    localRef: caseLocalReference.value.trim(),
                    reportedAt: notificationTimestamp.value,
                    onsetDate: onsetDate.value || null,
                    classification: caseClassification.value,
                    classDate: classificationDate.value || null,
                    remarks: caseRemarks.value.trim(),
                    confirmedNewEpisode: true,
                    checkToken: notificationCheckToken
                };

                const created = await requestJson("/api/cases", jsonOptions("POST", newCase));

                alert("Case registered successfully. Case reference: " + (created ? created.caseNo : ""));
            }

            else {
                // UPDATE PERMITTED INFORMATION ONLY
                const changes = {
                    onsetDate: onsetDate.value || null,
                    classification: caseClassification.value,
                    classDate: classificationDate.value || null,
                    status: caseStatus.value,
                    outcome: caseOutcome.value,
                    outDate: outcomeDate.value || null,
                    reviewed: confirmReviewed.checked,
                    remarks: caseRemarks.value.trim()
                };

                await requestJson("/api/cases/" + encodeURIComponent(editingCaseReference), jsonOptions("PUT", changes, editingCaseRevision));
                alert("Case updated successfully.");
            }

            clearCaseForm();
            resetNotificationCheck();
            await loadCases();
            currentCasePage = 1;
            refreshCaseRecords();
        }

        catch (error) {
            console.error("Error saving case:", error);
            alert(error.message || "An error occurred while saving the case.");
        }
    });

    // =====================================
    // CASE RECORDS ELEMENTS
    // =====================================

    const searchCases = document.getElementById("searchCases");
    const filterClassification = document.getElementById("filterClassification");
    const filterStatus = document.getElementById("filterStatus");
    const filterDateFrom = document.getElementById("filterDateFrom");
    const filterDateTo = document.getElementById("filterDateTo");
    const clearCaseFiltersButton = document.getElementById("clearCaseFilters");
    const caseTableBody = document.getElementById("caseTableBody");
    const casePreviousPage = document.getElementById("casePreviousPage");
    const caseNextPage = document.getElementById("caseNextPage");
    const casePageInformation = document.getElementById("casePageInformation");
    const caseDetailsSection = document.getElementById("caseDetailsSection");
    const caseDetailsContent = document.getElementById("caseDetailsContent");
    const caseFollowupsBody = document.getElementById("caseFollowupsBody");
    const closeCaseDetailsButton = document.getElementById("closeCaseDetails");
    const editSelectedCaseButton = document.getElementById("editSelectedCase");
    const requestCaseDeletionButton = document.getElementById("requestCaseDeletion");

    if (!searchCases || !filterFacility || !filterDisease || !filterClassification || !filterStatus || !filterDateFrom || !filterDateTo || !clearCaseFiltersButton || !caseTableBody || !casePreviousPage || !caseNextPage || !casePageInformation || !caseDetailsSection || !caseDetailsContent || !caseFollowupsBody || !closeCaseDetailsButton || !editSelectedCaseButton || !requestCaseDeletionButton) {
        console.error("Some Case Records elements are missing.");
        return;
    }

    // =====================================
    // FILTER AND DISPLAY CASES
    // =====================================

    function getFilteredCases() {
        return listedCases;
    }

    async function searchCaseRecords() {
        const request = ++caseSearchRequest;
        if (filterDateFrom.value && filterDateTo.value && filterDateFrom.value > filterDateTo.value) {
            listedCases = [];
            displayCases();
            caseTableBody.replaceChildren(createEmptyRow(8, "Reported From must be on or before Reported Until."));
            return;
        }
        const params = new URLSearchParams();
        const filters = {
            q: searchCases.value.trim(), facNo: filterFacility.value, disease: filterDisease.value,
            classification: filterClassification.value, status: filterStatus.value,
            dateFrom: filterDateFrom.value, dateTo: filterDateTo.value
        };
        Object.entries(filters).forEach(function ([key, value]) {
            if (value) params.set(key, value);
        });
        try {
            const result = await requestJson("/api/cases?" + params.toString());
            if (request !== caseSearchRequest) return;
            listedCases = result.map(mapCase);
            displayCases();
        } catch (error) {
            if (request !== caseSearchRequest) return;
            listedCases = [];
            displayCases();
            caseTableBody.replaceChildren(createEmptyRow(8, error.message || "Unable to search cases."));
        }
    }

    function displayCases() {
        const filtered = getFilteredCases();
        const totalPages = Math.max(1, Math.ceil(filtered.length / casesPerPage));

        currentCasePage = Math.min(currentCasePage, totalPages);

        const startIndex = (currentCasePage - 1) * casesPerPage;
        const pageRecords = filtered.slice(startIndex, startIndex + casesPerPage);

        caseTableBody.innerHTML = "";

        if (pageRecords.length === 0) {
            caseTableBody.appendChild(createEmptyRow(8, cases.length === 0 ? "No cases available." : "No matching cases found."));
        }

        pageRecords.forEach(function (item) {
            const row = document.createElement("tr");

            if (sameReference(item.caseReference, selectedCaseReference || "")) {
                row.className = "selected-row";
            }

            const values = [
                item.caseReference,
                item.patientReference,
                item.disease,
                item.facility,
                formatDateTime(item.notifiedAt),
                item.classification,
                item.status
            ];

            values.forEach(function (value, index) {
                const cell = document.createElement("td");

                if (index === 5 || index === 6) {
                    cell.appendChild(createStatusBadge(value));
                }

                else {
                    cell.textContent = value || "N/A";
                }

                row.appendChild(cell);
            });

            const actionsCell = document.createElement("td");
            const viewButton = document.createElement("button");

            viewButton.type = "button";
            viewButton.textContent = "View";
            viewButton.className = "view-button";
            viewButton.dataset.reference = item.caseReference;

            actionsCell.appendChild(viewButton);
            row.appendChild(actionsCell);
            caseTableBody.appendChild(row);
        });

        casePageInformation.textContent = "Page " + currentCasePage + " of " + totalPages;
        casePreviousPage.disabled = currentCasePage === 1;
        caseNextPage.disabled = currentCasePage === totalPages;
    }

    refreshCaseRecords = searchCaseRecords;

    let searchTimer;
    [searchCases, filterFacility, filterDisease, filterClassification, filterStatus, filterDateFrom, filterDateTo].forEach(function (element) {
        element.addEventListener(element.tagName === "INPUT" && element.type === "text" ? "input" : "change", function () {
            currentCasePage = 1;
            clearTimeout(searchTimer);
            searchTimer = setTimeout(searchCaseRecords, element === searchCases ? 250 : 0);
        });
    });

    clearCaseFiltersButton.addEventListener("click", function () {
        searchCases.value = "";
        filterFacility.value = "";
        filterDisease.value = "";
        filterClassification.value = "";
        filterStatus.value = "";
        filterDateFrom.value = "";
        filterDateTo.value = "";
        currentCasePage = 1;
        searchCaseRecords();
    });

    casePreviousPage.addEventListener("click", function () {
        if (currentCasePage > 1) {
            currentCasePage--;
            displayCases();
        }
    });

    caseNextPage.addEventListener("click", function () {
        const totalPages = Math.max(1, Math.ceil(getFilteredCases().length / casesPerPage));

        if (currentCasePage < totalPages) {
            currentCasePage++;
            displayCases();
        }
    });

    // =====================================
    // SELECTED CASE DETAILS
    // =====================================

    function createDetailItem(label, value) {
        const wrapper = document.createElement("div");
        const title = document.createElement("strong");
        const text = document.createElement("p");

        wrapper.className = "record-detail-item";
        title.textContent = label;
        text.textContent = value || "N/A";

        wrapper.appendChild(title);
        wrapper.appendChild(text);
        return wrapper;
    }

    function cancelCaseDetails() {
        caseDetailsRequest++;
        selectedCaseReference = null;
        selectedCaseRevision = null;
        editSelectedCaseButton.disabled = true;
        requestCaseDeletionButton.disabled = true;
        caseDetailsSection.style.display = "none";
    }

    async function showCaseDetails(reference) {
        const request = ++caseDetailsRequest;
        selectedCaseReference = null;
        selectedCaseRevision = null;
        editSelectedCaseButton.disabled = true;
        requestCaseDeletionButton.disabled = true;
        caseDetailsContent.textContent = "Loading saved case " + reference + "...";
        caseFollowupsBody.replaceChildren(createEmptyRow(10, "Loading follow-up activities..."));
        caseDetailsSection.style.display = "block";
        displayCases();
        let detail = findCase(reference);
        let linked = getLinkedFollowups(reference);

        // Load the saved case and its follow-up records from the server.
        try {
            const [savedCase, savedFollowups] = await Promise.all([
                requestJson("/api/cases/" + encodeURIComponent(reference)),
                requestJson("/api/cases/" + encodeURIComponent(reference) + "/followups")
            ]);
            if (request !== caseDetailsRequest) return;

            if (savedCase) {
                detail = mapCase(savedCase);
            }

            if (Array.isArray(savedFollowups)) {
                linked = savedFollowups.map(mapFollowup);
            }
        }

        catch (error) {
            if (request !== caseDetailsRequest) return;
            cancelCaseDetails();
            alert(error.message || "Unable to load the saved case and linked follow-ups.");
            return;
        }

        if (!detail) {
            cancelCaseDetails();
            alert("The selected case could not be found.");
            return;
        }

        selectedCaseReference = detail.caseReference;
        selectedCaseRevision = detail.revision;
        editSelectedCaseButton.disabled = false;
        requestCaseDeletionButton.disabled = false;
        const savedIndex = cases.findIndex(item => sameReference(item.caseReference, reference));
        if (savedIndex >= 0) cases[savedIndex] = detail;
        else cases.push(detail);
        for (let index = followups.length - 1; index >= 0; index--) {
            if (sameReference(followups[index].caseReference, reference)) followups.splice(index, 1);
        }
        followups.push(...linked);

        caseDetailsContent.innerHTML = "";

        const grid = document.createElement("div");
        grid.className = "record-detail-grid";

        grid.appendChild(createDetailItem("Case Reference", detail.caseReference));
        grid.appendChild(createDetailItem("Patient Reference", detail.patientReference));
        grid.appendChild(createDetailItem("Patient Name", detail.patientName));
        grid.appendChild(createDetailItem("Disease", detail.disease));
        grid.appendChild(createDetailItem("Reporting Facility", detail.facility));
        grid.appendChild(createDetailItem("Facility Notification Reference", detail.localRef));
        grid.appendChild(createDetailItem("Notification", formatDateTime(detail.notifiedAt)));
        grid.appendChild(createDetailItem("Onset Date", detail.onsetDate));
        grid.appendChild(createDetailItem("Episode Residence (Locality)", detail.locality));
        grid.appendChild(createDetailItem("Episode Barangay Code", detail.barangayCode));
        grid.appendChild(createDetailItem("Episode Barangay Name", detail.barangayName));
        grid.appendChild(createDetailItem("Episode City / Municipality Code", detail.cityCode));
        grid.appendChild(createDetailItem("Episode City / Municipality Name", detail.cityName));
        grid.appendChild(createDetailItem("Classification", detail.classification));
        grid.appendChild(createDetailItem("Classification Assessment Date", detail.classDate));
        grid.appendChild(createDetailItem("Status", detail.status));
        grid.appendChild(createDetailItem("Outcome", detail.outcome));
        grid.appendChild(createDetailItem("Outcome Date", detail.outDate));
        grid.appendChild(createDetailItem("Episode Address", detail.address));
        grid.appendChild(createDetailItem("Remarks", detail.remarks));

        caseDetailsContent.appendChild(grid);

        caseFollowupsBody.innerHTML = "";

        if (linked.length === 0) {
            caseFollowupsBody.appendChild(createEmptyRow(10, "No follow-up activities recorded."));
        }

        linked.slice().sort(function (a, b) {
            return new Date(b.attemptDate) - new Date(a.attemptDate);
        }).forEach(function (item) {
            const row = document.createElement("tr");
            const values = [
                item.visitNo,
                item.method,
                formatDateTime(item.attemptDate),
                item.contact,
                item.attemptStatus,
                item.finding,
                item.nextDate,
                item.remarks,
                item.facNo + " — " + item.facilityName,
                item.staff
            ];

            values.forEach(function (value, index) {
                const cell = document.createElement("td");

                if (index === 4) {
                    cell.appendChild(createStatusBadge(value));
                }

                else {
                    cell.textContent = value || "N/A";
                }

                row.appendChild(cell);
            });

            caseFollowupsBody.appendChild(row);
        });

        caseDetailsSection.style.display = "block";
        caseDetailsSection.scrollIntoView({ behavior: "smooth", block: "start" });
        displayCases();
    }

    caseTableBody.addEventListener("click", function (event) {
        const target = event.target;

        if (target.matches(".view-button")) {
            showCaseDetails(target.dataset.reference);
        }
    });

    closeCaseDetailsButton.addEventListener("click", function () {
        cancelCaseDetails();
        displayCases();
    });

    // =====================================
    // EDIT SELECTED CASE
    // =====================================

    editSelectedCaseButton.addEventListener("click", function () {
        const item = findCase(selectedCaseReference || "");

        if (!item) {
            alert("Select a case first.");
            return;
        }

        loadCaseIntoForm(item);
        openView("registrationView");
        caseClassification.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    // =====================================
    // CONTROLLED CASE DELETION
    // =====================================

    requestCaseDeletionButton.addEventListener("click", async function () {
        const item = findCase(selectedCaseReference || "");

        if (!item) {
            alert("Select a case first.");
            return;
        }

        if (!confirm("Delete case " + item.caseReference + "? Cases referenced by other records cannot be removed.")) {
            return;
        }

        try {
            await requestJson("/api/cases/" + encodeURIComponent(item.caseReference), jsonOptions("DELETE", undefined, selectedCaseRevision));

            alert("Case removed successfully.");
            if (sameReference(selectedCaseReference || "", item.caseReference)) cancelCaseDetails();
            await loadCases();
            displayCases();
        }

        catch (error) {
            console.error("Error deleting case:", error);
            alert(error.message || "The case could not be removed.");
        }
    });

    // =====================================
    // FOLLOW-UP ELEMENTS
    // =====================================

    const followupFormHeading = document.getElementById("followupFormHeading");
    const followupCaseReference = document.getElementById("followupCaseReference");
    const activityNumber = document.getElementById("activityNumber");
    const activityFacility = document.getElementById("activityFacility");
    const activityMethod = document.getElementById("activityMethod");
    const attemptDate = document.getElementById("attemptDate");
    const attemptStatus = document.getElementById("attemptStatus");
    const activityContact = document.getElementById("activityContact");
    const activityStaff = document.getElementById("activityStaff");

    function followPath(key) {
        return JSON.parse(key).map(encodeURIComponent).join("/");
    }
    const activityFinding = document.getElementById("activityFinding");
    const nextDate = document.getElementById("nextDate");
    const activityRemarks = document.getElementById("activityRemarks");
    const saveFollowupButton = document.getElementById("saveFollowup");
    const clearFollowupButton = document.getElementById("clearFollowup");
    const followupRemovalSection = document.getElementById("followupRemovalSection");
    const removalSummary = document.getElementById("removalSummary");
    const removalReason = document.getElementById("removalReason");
    const cancelRemovalButton = document.getElementById("cancelRemoval");
    const confirmRemovalButton = document.getElementById("confirmRemoval");
    const searchFollowups = document.getElementById("searchFollowups");
    const followupTableBody = document.getElementById("followupTableBody");
    const previousFollowupPage = document.getElementById("previousFollowupPage");
    const nextFollowupPage = document.getElementById("nextFollowupPage");
    const followupPageInformation = document.getElementById("followupPageInformation");

    if (!followupFormHeading || !followupCaseReference || !activityNumber || !activityMethod || !attemptDate || !attemptStatus || !activityContact || !activityFinding || !nextDate || !activityRemarks || !saveFollowupButton || !clearFollowupButton || !followupRemovalSection || !removalSummary || !removalReason || !cancelRemovalButton || !confirmRemovalButton || !searchFollowups || !followupTableBody || !previousFollowupPage || !nextFollowupPage || !followupPageInformation) {
        console.error("Some Follow-up elements are missing.");
        return;
    }

    function updateContactFields() {
        const reached = activityContact.value === "Reached";
        const statuses = { Reached: "Successful contact", NotReached: "Unsuccessful", Declined: "Declined" };
        attemptStatus.value = statuses[activityContact.value] || "";
        activityFinding.disabled = !reached;
        activityFinding.required = reached;
        if (!reached) activityFinding.value = "";
    }

    activityContact.addEventListener("change", updateContactFields);

    // =====================================
    // FOLLOW-UP FORM
    // =====================================

    function clearFollowupForm() {
        followupCaseReference.value = "";
        activityNumber.value = "";
        activityMethod.value = "";
        attemptDate.value = "";
        attemptStatus.value = "";
        activityStaff.value = "";
        activityFacility.value = "";
        activityContact.value = "";
        activityFinding.value = "";
        nextDate.value = "";
        activityRemarks.value = "";
        updateContactFields();

        followupCaseReference.disabled = false;

        editingFollowId = null;
        editingFollowRevision = null;
        followupFormHeading.textContent = "Follow-up Details";
        saveFollowupButton.textContent = "Save Follow-up";
    }

    clearFollowupButton.addEventListener("click", clearFollowupForm);

    function validateFollowup() {
        const reference = followupCaseReference.value.trim();

        if (!reference) {
            alert("Please enter the Case Reference.");
            followupCaseReference.focus();
            return false;
        }

        const linkedCase = findCase(reference);

        if (!activityMethod.value) {
            alert("Please select the follow-up Method.");
            activityMethod.focus();
            return false;
        }

        if (!attemptDate.value) {
            alert("Please enter the Attempt Date and Time.");
            attemptDate.focus();
            return false;
        }

        if (new Date(attemptDate.value) > new Date()) {
            alert("Attempt Date and Time cannot be in the future.");
            attemptDate.focus();
            return false;
        }

        if (linkedCase && linkedCase.notifiedAt && new Date(attemptDate.value) < new Date(linkedCase.notifiedAt)) {
            alert("A follow-up activity cannot take place before the case was notified.");
            attemptDate.focus();
            return false;
        }

        if (!activityContact.value || !activityStaff.value.trim() || !activityFacility.value) {
            alert("Contact result, activity facility, and staff are required.");
            return false;
        }
        if (activityContact.value === "Reached") {
            if (!activityFinding.value.trim()) {
                alert("Please enter the Finding for a successful contact.");
                activityFinding.focus();
                return false;
            }
        }
        else if (activityFinding.value.trim()) {
            alert("Findings are recorded only for successful contacts. Explain unsuccessful or declined attempts in Remarks.");
            return false;
        }

        if (nextDate.value && nextDate.value < attemptDate.value.slice(0, 10)) {
            alert("The Next Follow-up Date cannot be before the attempt date.");
            nextDate.focus();
            return false;
        }

        return true;
    }

    saveFollowupButton.addEventListener("click", async function () {
        if (!validateFollowup()) {
            return;
        }

        const data = {
            caseNo: followupCaseReference.value.trim(),
            facNo: activityFacility.value,
            method: activityMethod.value,
            contact: activityContact.value.trim() || null,
            finding: activityFinding.value.trim() || null,
            remarks: activityRemarks.value.trim() || null,
            attemptDate: attemptDate.value,
            nextDate: nextDate.value || null,
            staff: activityStaff.value.trim()
        };

        try {
            if (editingFollowId === null) {
                // ADD NEW FOLLOW-UP
                await requestJson("/api/followups", jsonOptions("POST", data));
                alert("Follow-up activity saved successfully.");
            }

            else {
                // CORRECT EXISTING FOLLOW-UP
                await requestJson("/api/followups/" + followPath(editingFollowId), jsonOptions("PUT", data, editingFollowRevision));
                alert("Follow-up activity corrected successfully.");
            }

            clearFollowupForm();
            await loadFollowups();
            currentFollowupPage = 1;
            displayFollowups();
        }

        catch (error) {
            console.error("Error saving follow-up:", error);
            alert(error.message || "An error occurred while saving the follow-up activity.");
        }
    });

    // =====================================
    // DISPLAY FOLLOW-UP RECORDS
    // =====================================

    function getFilteredFollowups() {
        const searchValue = searchFollowups.value.toLowerCase().trim();

        return followups.filter(function (item) {
            return !searchValue
                || String(item.caseReference).toLowerCase().includes(searchValue)
                || String(item.method).toLowerCase().includes(searchValue)
                || String(item.contact).toLowerCase().includes(searchValue)
                || String(item.attemptStatus).toLowerCase().includes(searchValue);
        }).sort(function (a, b) {
            const timeA = new Date(a.attemptDate).getTime() || 0;
            const timeB = new Date(b.attemptDate).getTime() || 0;

            if (timeA !== timeB) {
                return timeB - timeA;
            }

            return a.caseReference.localeCompare(b.caseReference) || b.visitNo - a.visitNo;
        });
    }

    function displayFollowups() {
        const filtered = getFilteredFollowups();
        const totalPages = Math.max(1, Math.ceil(filtered.length / followupsPerPage));

        currentFollowupPage = Math.min(currentFollowupPage, totalPages);

        const startIndex = (currentFollowupPage - 1) * followupsPerPage;
        const pageRecords = filtered.slice(startIndex, startIndex + followupsPerPage);

        followupTableBody.innerHTML = "";

        if (pageRecords.length === 0) {
            followupTableBody.appendChild(createEmptyRow(8, followups.length === 0 ? "No follow-up activities available." : "No matching follow-up activities found."));
        }

        pageRecords.forEach(function (item) {
            const row = document.createElement("tr");
            const values = [
                item.caseReference,
                item.visitNo,
                item.method,
                formatDateTime(item.attemptDate),
                item.contact,
                item.attemptStatus,
                item.nextDate
            ];

            values.forEach(function (value, index) {
                const cell = document.createElement("td");

                if (index === 5) {
                    cell.appendChild(createStatusBadge(value));
                }

                else {
                    cell.textContent = value || "N/A";
                }

                row.appendChild(cell);
            });

            const actionsCell = document.createElement("td");
            const editButton = document.createElement("button");
            const removeButton = document.createElement("button");

            editButton.type = "button";
            editButton.textContent = "Correct";
            editButton.className = "edit-button";
            editButton.dataset.followId = item.followId;

            removeButton.type = "button";
            removeButton.textContent = "Remove";
            removeButton.className = "delete-button";
            removeButton.dataset.followId = item.followId;

            actionsCell.appendChild(editButton);
            actionsCell.appendChild(removeButton);
            row.appendChild(actionsCell);
            followupTableBody.appendChild(row);
        });

        followupPageInformation.textContent = "Page " + currentFollowupPage + " of " + totalPages;
        previousFollowupPage.disabled = currentFollowupPage === 1;
        nextFollowupPage.disabled = currentFollowupPage === totalPages;
    }

    refreshFollowupRecords = async function () {
        await loadFollowups();
        displayFollowups();
    };

    searchFollowups.addEventListener("input", function () {
        currentFollowupPage = 1;
        displayFollowups();
    });

    previousFollowupPage.addEventListener("click", function () {
        if (currentFollowupPage > 1) {
            currentFollowupPage--;
            displayFollowups();
        }
    });

    nextFollowupPage.addEventListener("click", function () {
        const totalPages = Math.max(1, Math.ceil(getFilteredFollowups().length / followupsPerPage));

        if (currentFollowupPage < totalPages) {
            currentFollowupPage++;
            displayFollowups();
        }
    });

    // =====================================
    // CORRECT AND REMOVE FOLLOW-UPS
    // =====================================

    function hideRemovalSection() {
        removingFollowup = null;
        removalReason.value = "";
        followupRemovalSection.style.display = "none";
    }

    followupTableBody.addEventListener("click", function (event) {
        const target = event.target;

        if (!target.matches(".edit-button, .delete-button")) {
            return;
        }

        const item = followups.find(function (record) {
            return String(record.followId) === target.dataset.followId;
        });

        if (!item) {
            return;
        }

        // CORRECT RECORD
        if (target.classList.contains("edit-button")) {
            hideRemovalSection();

            followupCaseReference.value = item.caseReference;
            activityNumber.value = item.visitNo;
            activityStaff.value = item.staff;
            activityFacility.value = item.facNo;
            activityMethod.value = item.method;
            attemptDate.value = item.attemptDate;
            attemptStatus.value = item.attemptStatus;
            activityContact.value = item.contact;
            activityFinding.value = item.finding;
            nextDate.value = item.nextDate;
            activityRemarks.value = item.remarks;
            updateContactFields();

            followupCaseReference.disabled = true;

            editingFollowId = item.followId;
            editingFollowRevision = item.revision;
            followupFormHeading.textContent = "Correct Follow-up Activity";
            saveFollowupButton.textContent = "Save Correction";
            followupCaseReference.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        // REMOVE RECORD
        if (target.classList.contains("delete-button")) {
            removingFollowup = item;

            removalSummary.textContent = "Case " + item.caseReference + ", activity " + item.visitNo + " (" + item.method + ", " + item.attemptStatus + "). Remove it only if it was entered by mistake.";
            removalReason.value = "";
            followupRemovalSection.style.display = "block";
            followupRemovalSection.scrollIntoView({ behavior: "smooth", block: "center" });
        }
    });

    cancelRemovalButton.addEventListener("click", hideRemovalSection);

    confirmRemovalButton.addEventListener("click", async function () {
        if (!removingFollowup) {
            return;
        }

        if (!removalReason.value) {
            alert("Please select why this entry is being removed.");
            removalReason.focus();
            return;
        }

        // A genuine unsuccessful or declined attempt is part of the case history.
        if (removalReason.value === "unsuccessful") {
            alert("A genuine unsuccessful or declined attempt cannot be removed. It shows the effort made to reach the patient. Correct the entry instead if its details are wrong.");
            return;
        }

        if (!confirm("Remove this follow-up activity as an erroneous entry?")) {
            return;
        }

        try {
            await requestJson("/api/followups/" + followPath(removingFollowup.followId), jsonOptions("DELETE", {
                reason: "Entered in error"
            }, removingFollowup.revision));

            alert("Follow-up activity removed successfully.");
            hideRemovalSection();
            clearFollowupForm();
            await loadFollowups();
            displayFollowups();
        }

        catch (error) {
            console.error("Error removing follow-up:", error);
            alert(error.message || "The follow-up activity could not be removed.");
        }
    });

    // =====================================
    // COVERAGE REPORT (REPORT 3)
    // =====================================

    const reportDateFrom = document.getElementById("reportDateFrom");
    const reportDateTo = document.getElementById("reportDateTo");
    const reportStatus = document.getElementById("reportStatus");
    const reportMinimumCount = document.getElementById("reportMinimumCount");
    const generateCoverageReportButton = document.getElementById("generateCoverageReport");
    const clearCoverageFiltersButton = document.getElementById("clearCoverageFilters");
    const reportTotalCases = document.getElementById("reportTotalCases");
    const reportTotalActivities = document.getElementById("reportTotalActivities");
    const reportWithoutFollowup = document.getElementById("reportWithoutFollowup");
    const reportLatestActivity = document.getElementById("reportLatestActivity");
    const coverageTableBody = document.getElementById("coverageTableBody");
    const coverageGeneratedMessage = document.getElementById("coverageGeneratedMessage");

    if (!reportDateFrom || !reportDateTo || !reportDisease || !reportStatus || !reportLocality || !reportMinimumCount || !generateCoverageReportButton || !clearCoverageFiltersButton || !reportTotalCases || !reportTotalActivities || !reportWithoutFollowup || !reportLatestActivity || !coverageTableBody || !coverageGeneratedMessage) {
        console.error("Some Coverage Report elements are missing.");
        return;
    }

    function resetCoverageDisplay() {
        coverageReportRequest++;
        reportTotalCases.textContent = "0";
        reportTotalActivities.textContent = "0";
        reportWithoutFollowup.textContent = "0";
        reportLatestActivity.textContent = "None";

        coverageTableBody.innerHTML = "";
        coverageTableBody.appendChild(createEmptyRow(7, "Generate a report to display follow-up coverage."));
        coverageGeneratedMessage.textContent = "No report generated yet.";
    }

    async function generateCoverageReport() {
        const request = ++coverageReportRequest;
        const dateFrom = reportDateFrom.value;
        const dateTo = reportDateTo.value;

        if (!dateFrom || !dateTo) {
            alert("Please select both the Reported From and Reported Until dates.");
            (dateFrom ? reportDateTo : reportDateFrom).focus();
            return;
        }

        if (dateFrom > dateTo) {
            alert("The starting date cannot be later than the ending date.");
            return;
        }

        // A minimum of 0 keeps cases without any follow-up.
        const minimumValue = reportMinimumCount.value.trim() === "" ? "0" : reportMinimumCount.value.trim();
        const minimumCount = Number(minimumValue);

        if (!Number.isInteger(minimumCount) || minimumCount < 0) {
            alert("Minimum activity count must be zero or a positive whole number.");
            reportMinimumCount.focus();
            return;
        }

        const params = new URLSearchParams({
            dateFrom: dateFrom,
            dateTo: dateTo,
            minCount: String(minimumCount)
        });

        if (reportDisease.value) {
            params.set("disease", reportDisease.value);
        }

        if (reportStatus.value) {
            params.set("status", reportStatus.value);
        }

        if (reportLocality.value) {
            params.set("locality", reportLocality.value);
        }

        let report;

        try {
            report = await requestJson("/api/reports/followup-coverage?" + params.toString());
        }

        catch (error) {
            if (request !== coverageReportRequest) return;
            console.error("Error generating report:", error);
            alert(error.message || "Unable to generate the report.");
            return;
        }

        if (request !== coverageReportRequest) return;
        const rows = report && report.rows ? report.rows : [];

        // ---------------------------------
        // SUMMARY
        // ---------------------------------

        let totalActivities = 0;
        let withoutFollowup = 0;
        let latest = "";

        rows.forEach(function (row) {
            totalActivities += row.activityCount;

            if (row.activityCount === 0) {
                withoutFollowup++;
            }

            if (row.latestActivity && row.latestActivity > latest) {
                latest = row.latestActivity;
            }
        });

        reportTotalCases.textContent = rows.length;
        reportTotalActivities.textContent = totalActivities;
        reportWithoutFollowup.textContent = withoutFollowup;
        reportLatestActivity.textContent = latest ? formatDateTime(latest) : "None";

        // ---------------------------------
        // TABLE (already ordered by activity count, then case reference)
        // ---------------------------------

        coverageTableBody.innerHTML = "";

        if (rows.length === 0) {
            const message = report && report.message
                ? report.message
                : "No cases match the selected filters.";

            coverageTableBody.appendChild(createEmptyRow(7, message));
            coverageGeneratedMessage.textContent = message;
            return;
        }

        rows.forEach(function (item) {
            const row = document.createElement("tr");
            const values = [
                item.caseNo,
                item.patNo,
                item.diseaseName,
                item.facNo,
                item.facilityName,
                item.activityCount,
                item.latestActivity ? formatDateTime(item.latestActivity) : "No activity"
            ];

            values.forEach(function (value) {
                const cell = document.createElement("td");
                cell.textContent = value === null || value === undefined || value === "" ? "N/A" : value;
                row.appendChild(cell);
            });

            coverageTableBody.appendChild(row);
        });

        coverageGeneratedMessage.textContent = "Report generated successfully. " + rows.length + " case(s) listed.";
    }

    function clearCoverageFilters() {
        reportDateFrom.value = "";
        reportDateTo.value = "";
        reportDisease.value = "";
        reportStatus.value = "";
        reportLocality.value = "";
        reportMinimumCount.value = "0";
        resetCoverageDisplay();
    }

    generateCoverageReportButton.addEventListener("click", generateCoverageReport);
    clearCoverageFiltersButton.addEventListener("click", clearCoverageFilters);

    // =====================================
    // INITIAL DISPLAY
    // =====================================

    async function initializeData() {
        await loadLookups();
        await loadCases();
        await loadFollowups();

        displayCases();
        displayFollowups();
    }

    clearCaseForm();
    clearFollowupForm();
    resetNotificationCheck();
    resetCoverageDisplay();
    initializeData();

    console.log("Case management panels initialized successfully.");
}

// =====================================
// PAGE INITIALIZATION
// =====================================

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeCasePanels);
}

else {
    initializeCasePanels();
}
